import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearAllLocalData,
  DATA_CHANGED_EVENT,
  db,
} from '../db/db';
import { importBackupData } from '../db/backup';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useToast } from './ToastContext';
import {
  fetchAuthMe,
  postLogout,
  pullCloudSync,
  pushCloudSync,
  type AuthUser,
} from '../utils/api';

interface AuthSyncContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  backendAvailable: boolean;
  syncing: boolean;
  syncError: string | null;
  pendingSync: boolean;
  lastSyncedAt: number | null;
  refreshAuth: () => Promise<AuthUser | null>;
  syncNow: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthSyncContext = createContext<AuthSyncContextValue | null>(null);

const LAST_SYNCED_KEY = 'catatan-buku:last-synced-at';
const SYNC_DIRTY_KEY = 'catatan-buku:sync-dirty';

function readLastSyncedAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNCED_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeLastSyncedAt(ts: number | null): void {
  try {
    if (ts === null) {
      localStorage.removeItem(LAST_SYNCED_KEY);
    } else {
      localStorage.setItem(LAST_SYNCED_KEY, String(ts));
    }
  } catch {
    // Ignore storage errors
  }
}

function readDirtyFlag(): boolean {
  try {
    return localStorage.getItem(SYNC_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDirtyFlag(dirty: boolean): void {
  try {
    if (dirty) {
      localStorage.setItem(SYNC_DIRTY_KEY, '1');
    } else {
      localStorage.removeItem(SYNC_DIRTY_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthSyncProvider({ children }: { children: ReactNode }) {
  const isOnline = useOnlineStatus();
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingSync, setPendingSync] = useState<boolean>(readDirtyFlag);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(readLastSyncedAt);

  const syncingRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  const pushLocalToCloud = useCallback(async (): Promise<boolean> => {
    if (syncingRef.current || !navigator.onLine) return false;
    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);
    try {
      const [books, sessions, notes, goalsRecord] = await Promise.all([
        db.books.toArray(),
        db.sessions.toArray(),
        db.notes.toArray(),
        db.goals.get('default'),
      ]);
      const goals = goalsRecord
        ? {
            dailyUnit: goalsRecord.dailyUnit,
            dailyTarget: goalsRecord.dailyTarget,
            yearlyBooksTarget: goalsRecord.yearlyBooksTarget,
            updatedAt: goalsRecord.updatedAt,
          }
        : undefined;
      const res = await pushCloudSync({
        books,
        sessions,
        notes,
        ...(goals ? { goals } : {}),
      });
      if (res.coverUpdates) {
        const entries = Object.entries(res.coverUpdates);
        if (entries.length > 0) {
          await db.transaction('rw', db.books, async () => {
            for (const [idStr, coverUrl] of entries) {
              const id = Number(idStr);
              if (Number.isFinite(id)) {
                await db.books.update(id, { coverUrl });
              }
            }
          });
        }
      }
      writeDirtyFlag(false);
      setPendingSync(false);
      setLastSyncedAt(res.lastSyncedAt);
      writeLastSyncedAt(res.lastSyncedAt);
      return true;
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Gagal sinkronisasi');
      return false;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, []);

  const reconcileWithCloud = useCallback(async (): Promise<void> => {
    if (syncingRef.current || !navigator.onLine) return;

    if (readDirtyFlag()) {
      await pushLocalToCloud();
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);
    try {
      const cloud = await pullCloudSync();
      const [localCount, localGoals] = await Promise.all([
        db.books.count(),
        db.goals.get('default'),
      ]);
      const hasLocalData = localCount > 0 || Boolean(localGoals);
      const localTs = readLastSyncedAt();

      if (cloud.lastSyncedAt !== null) {
        if (
          !hasLocalData ||
          localTs === null ||
          cloud.lastSyncedAt > localTs
        ) {
          await importBackupData(
            {
              version: 1,
              app: 'catatan-buku',
              exportedAt: Date.now(),
              data: cloud.data,
            },
            'replace',
            { skipNotify: true },
          );
          setLastSyncedAt(cloud.lastSyncedAt);
          writeLastSyncedAt(cloud.lastSyncedAt);
        }
      } else if (hasLocalData && cloud.data.books.length === 0 && !cloud.data.goals) {
        syncingRef.current = false;
        setSyncing(false);
        await pushLocalToCloud();
        return;
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Gagal sinkronisasi');
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [pushLocalToCloud]);

  const refreshAuth = useCallback(async (): Promise<AuthUser | null> => {
    if (!navigator.onLine) {
      setAuthLoading(false);
      setBackendAvailable(false);
      return null;
    }
    setAuthLoading(true);
    const result = await fetchAuthMe();
    setBackendAvailable(result.reachable);
    const nextUser = result.authenticated && result.user ? result.user : null;
    setUser(nextUser);
    setAuthLoading(false);
    return nextUser;
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth, isOnline]);

  // Auto-reconcile when authenticated and online, or when returning to tab
  useEffect(() => {
    if (!user || !isOnline) return;
    void reconcileWithCloud();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void reconcileWithCloud();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, isOnline, reconcileWithCloud]);

  // Listen for local Dexie mutations and mark dirty
  useEffect(() => {
    const onDataChanged = () => {
      writeDirtyFlag(true);
      setPendingSync(true);
    };
    window.addEventListener(DATA_CHANGED_EVENT, onDataChanged);
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, onDataChanged);
    };
  }, []);

  // Debounced auto-push whenever dirty + online + authenticated
  useEffect(() => {
    if (!user || !isOnline || !pendingSync) return;

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void pushLocalToCloud();
    }, 800);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [user, isOnline, pendingSync, pushLocalToCloud]);

  const syncNow = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    if (readDirtyFlag()) {
      const ok = await pushLocalToCloud();
      if (ok) showToast('Data tersinkronisasi ke cloud');
      else showToast('Gagal sinkronisasi ke cloud', 'error');
    } else {
      await reconcileWithCloud();
      showToast('Data diperbarui dari cloud');
    }
  }, [user, pushLocalToCloud, reconcileWithCloud, showToast]);

  const logout = useCallback(async () => {
    try {
      await postLogout();
      setUser(null);
      writeDirtyFlag(false);
      setPendingSync(false);
      writeLastSyncedAt(null);
      setLastSyncedAt(null);
      await clearAllLocalData();
      showToast('Berhasil keluar');
    } catch {
      showToast('Gagal keluar dari sesi', 'error');
    }
  }, [showToast]);

  return (
    <AuthSyncContext.Provider
      value={{
        user,
        authLoading,
        backendAvailable,
        syncing,
        syncError,
        pendingSync,
        lastSyncedAt,
        refreshAuth,
        syncNow,
        logout,
      }}
    >
      {children}
    </AuthSyncContext.Provider>
  );
}

export function useAuthSync(): AuthSyncContextValue {
  const ctx = useContext(AuthSyncContext);
  if (!ctx) {
    throw new Error('useAuthSync must be used inside AuthSyncProvider');
  }
  return ctx;
}
