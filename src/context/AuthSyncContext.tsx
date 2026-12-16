import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { db } from '../db/db';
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
  lastSyncedAt: number | null;
  refreshAuth: () => Promise<AuthUser | null>;
  pushToCloud: () => Promise<void>;
  pullFromCloud: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthSyncContext = createContext<AuthSyncContextValue | null>(null);

const LAST_SYNCED_KEY = 'catatan-buku:last-synced-at';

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

export function AuthSyncProvider({ children }: { children: ReactNode }) {
  const isOnline = useOnlineStatus();
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(readLastSyncedAt);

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

  const pushToCloud = useCallback(async () => {
    if (!user || syncing) return;
    setSyncing(true);
    try {
      const [books, sessions, notes] = await Promise.all([
        db.books.toArray(),
        db.sessions.toArray(),
        db.notes.toArray(),
      ]);
      const res = await pushCloudSync({ books, sessions, notes });
      setLastSyncedAt(res.lastSyncedAt);
      writeLastSyncedAt(res.lastSyncedAt);
      showToast('Data berhasil dikirim ke cloud');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengirim ke cloud',
        'error',
      );
    } finally {
      setSyncing(false);
    }
  }, [user, syncing, showToast]);

  const pullFromCloud = useCallback(async () => {
    if (!user || syncing) return;
    setSyncing(true);
    try {
      const res = await pullCloudSync();
      await importBackupData(
        {
          version: 1,
          app: 'catatan-buku',
          exportedAt: Date.now(),
          data: res.data,
        },
        'replace',
      );
      if (res.lastSyncedAt) {
        setLastSyncedAt(res.lastSyncedAt);
        writeLastSyncedAt(res.lastSyncedAt);
      }
      showToast('Data berhasil diambil dari cloud');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengambil dari cloud',
        'error',
      );
    } finally {
      setSyncing(false);
    }
  }, [user, syncing, showToast]);

  const logout = useCallback(async () => {
    try {
      await postLogout();
      setUser(null);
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
        lastSyncedAt,
        refreshAuth,
        pushToCloud,
        pullFromCloud,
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
