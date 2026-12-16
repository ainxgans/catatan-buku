import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sun,
  Moon,
  Monitor,
  Download,
  Upload,
  FileText,
  HardDrive,
  Wifi,
  WifiOff,
  KeyRound,
  CloudUpload,
  CloudDownload,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { db } from '../db/db';
import {
  exportBackupJson,
  importBackupData,
  validateBackupFile,
  type BackupPayload,
} from '../db/backup';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useToast } from '../context/ToastContext';
import { useAuthSync } from '../context/AuthSyncContext';
import { downloadMarkdown, generateNotesMarkdown } from '../utils/markdownExport';
import {
  getGoogleBooksApiKey,
  setGoogleBooksApiKey,
} from '../utils/bookSearch';
import { getGoogleLoginUrl } from '../utils/api';
import { formatDateTimeId, toLocalDateKey } from '../utils/format';
import { ConfirmModal } from '../components/ConfirmModal';

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { preference, systemPrefersDark, setTheme } = useTheme();
  const isOnline = useOnlineStatus();
  const { showToast } = useToast();
  const {
    user,
    authLoading,
    backendAvailable,
    syncing,
    lastSyncedAt,
    refreshAuth,
    pushToCloud,
    pullFromCloud,
    logout,
  } = useAuthSync();

  const books = useLiveQuery(() => db.books.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const notes = useLiveQuery(() => db.notes.toArray(), []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [importing, setImporting] = useState(false);
  const [pullConfirmOpen, setPullConfirmOpen] = useState(false);

  const [mdBookId, setMdBookId] = useState<string>('all');
  const [storageInfo, setStorageInfo] = useState<string | null>(null);
  const [googleApiKey, setGoogleApiKey] = useState<string>(getGoogleBooksApiKey);
  const [hasSavedApiKey, setHasSavedApiKey] = useState<boolean>(
    () => Boolean(getGoogleBooksApiKey()),
  );

  useEffect(() => {
    const authStatus = searchParams.get('auth');
    const authError = searchParams.get('auth_error');
    if (!authStatus && !authError) return;

    if (authStatus === 'ok') {
      showToast('Berhasil masuk dengan Google');
      void refreshAuth();
    } else if (authError === 'not_allowed') {
      showToast('Email ini tidak diizinkan mengakses aplikasi', 'error');
    } else if (authError) {
      showToast('Gagal masuk dengan Google. Coba lagi.', 'error');
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('auth');
    nextParams.delete('auth_error');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, showToast, refreshAuth]);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => {
          if (est.usage !== undefined) {
            const kb = Math.max(1, Math.round(est.usage / 1024));
            setStorageInfo(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
          }
        })
        .catch(() => {});
    }
  }, [books?.length, sessions?.length, notes?.length]);

  async function handleExportJson() {
    try {
      await exportBackupJson();
      showToast('Cadangan JSON diunduh');
    } catch {
      showToast('Gagal mengekspor cadangan', 'error');
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateBackupFile(parsed);
      setPendingBackup(validated);
      setImportMode('replace');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'File cadangan tidak valid.',
        'error',
      );
    }
  }

  async function handleConfirmImport() {
    if (!pendingBackup) return;
    setImporting(true);
    try {
      await importBackupData(pendingBackup, importMode);
      showToast('Data cadangan berhasil dipulihkan');
      setPendingBackup(null);
    } catch {
      showToast('Gagal memulihkan data cadangan', 'error');
    } finally {
      setImporting(false);
    }
  }

  function handlePullClick() {
    if ((books?.length ?? 0) > 0) {
      setPullConfirmOpen(true);
    } else {
      void pullFromCloud();
    }
  }

  async function handleConfirmPull() {
    setPullConfirmOpen(false);
    await pullFromCloud();
  }

  function handleSaveGoogleApiKey() {
    setGoogleBooksApiKey(googleApiKey);
    const saved = Boolean(googleApiKey.trim());
    setHasSavedApiKey(saved);
    showToast(saved ? 'API key Google Books disimpan' : 'API key dihapus');
  }

  function handleClearGoogleApiKey() {
    setGoogleApiKey('');
    setGoogleBooksApiKey('');
    setHasSavedApiKey(false);
    showToast('API key dihapus');
  }

  function handleExportMarkdown() {
    if (!books || !notes) return;
    const target: number | 'all' = mdBookId === 'all' ? 'all' : Number(mdBookId);
    const md = generateNotesMarkdown(books, notes, target);
    const suffix =
      target === 'all'
        ? 'semua-buku'
        : (books
            .find((b) => b.id === target)
            ?.title.toLowerCase()
            .replace(/[^a-z0-9]+/g, '-') ?? 'buku');
    downloadMarkdown(
      `catatan-buku-${suffix}-${toLocalDateKey(Date.now())}.md`,
      md,
    );
    showToast('Catatan Markdown diunduh');
  }

  const themeOptions: {
    value: ThemePreference;
    label: string;
    icon: typeof Sun;
  }[] = [
    {
      value: 'system',
      label: `Sistem (${systemPrefersDark ? 'Gelap' : 'Terang'})`,
      icon: Monitor,
    },
    { value: 'light', label: 'Terang', icon: Sun },
    { value: 'dark', label: 'Gelap', icon: Moon },
  ];

  return (
    <div className="space-y-4 px-4 pt-4">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-ink">Pengaturan</h1>
        <p className="text-xs text-ink-secondary">
          Akun cloud, tema tampilan, cadangan lokal, dan ekspor catatan
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">Akun &amp; Sinkronisasi Cloud</h2>
          {user && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
              <UserCheck className="h-3 w-3" />
              Terhubung
            </span>
          )}
        </div>

        {authLoading ? (
          <div className="h-12 animate-pulse rounded-xl bg-elevated" />
        ) : user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl bg-elevated p-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 shrink-0 rounded-full border border-line object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-ink-secondary">{user.email}</p>
                {lastSyncedAt && (
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Sync terakhir: {formatDateTimeId(lastSyncedAt)}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Keluar"
                onClick={() => void logout()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-ink-secondary transition hover:bg-danger-soft hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!isOnline || syncing}
                onClick={() => void pushToCloud()}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
              >
                <CloudUpload className="h-4 w-4" />
                <span>{syncing ? 'Menyinkronkan...' : 'Kirim ke Cloud'}</span>
              </button>

              <button
                type="button"
                disabled={!isOnline || syncing}
                onClick={handlePullClick}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-elevated px-3 text-xs font-semibold text-ink transition hover:bg-muted disabled:opacity-50"
              >
                <CloudDownload className="h-4 w-4" />
                <span>Ambil dari Cloud</span>
              </button>
            </div>
          </div>
        ) : !isOnline ? (
          <p className="text-xs text-ink-secondary">
            Mode offline — login Google dan sinkronisasi cloud tersedia saat online.
          </p>
        ) : !backendAvailable ? (
          <p className="text-xs text-ink-secondary">
            Backend belum aktif — data tetap tersimpan lokal di perangkat ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-ink-secondary">
              Masuk dengan Google untuk menyinkronkan buku, sesi baca, dan catatan ke
              PostgreSQL antar perangkat.
            </p>
            <a
              href={getGoogleLoginUrl()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              <span>Masuk dengan Google</span>
            </a>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <h2 className="text-sm font-bold text-ink">Tampilan</h2>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(value)}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[11px] font-semibold transition ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-bg text-ink-secondary hover:bg-elevated'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-ink">Cadangan Data (JSON)</h2>
          <p className="text-xs text-ink-secondary">
            Simpan seluruh buku, sesi baca, dan catatan ke file lokal.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-elevated px-3 text-xs font-semibold text-ink transition hover:bg-muted"
          >
            <Upload className="h-4 w-4" />
            <span>Impor JSON</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-ink">Ekspor Catatan (Markdown)</h2>
          <p className="text-xs text-ink-secondary">
            Unduh catatan bab dan kutipan dalam format .md yang rapi.
          </p>
        </div>

        <div className="flex gap-2">
          <select
            aria-label="Pilih buku untuk ekspor Markdown"
            value={mdBookId}
            onChange={(e) => setMdBookId(e.target.value)}
            className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="all">Semua Buku</option>
            {(books ?? []).map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!books || books.length === 0}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            <span>Unduh .md</span>
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div>
            <h2 className="text-sm font-bold text-ink">
              Pencarian Buku (Google Books API)
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Opsional: Google Books mewajibkan API key gratis (Google Cloud Console →
              Books API) untuk katalog buku Indonesia yang lebih lengkap. Tanpa key,
              pencarian memakai Open Library. Disimpan lokal di perangkat ini.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="password"
            aria-label="Google Books API Key"
            value={googleApiKey}
            onChange={(e) => setGoogleApiKey(e.target.value)}
            placeholder="AIza..."
            className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveGoogleApiKey}
            className="min-h-11 shrink-0 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            Simpan
          </button>
          {hasSavedApiKey && (
            <button
              type="button"
              onClick={handleClearGoogleApiKey}
              className="min-h-11 shrink-0 rounded-xl border border-line bg-elevated px-3 text-xs font-semibold text-ink-secondary transition hover:bg-danger-soft hover:text-danger"
            >
              Hapus
            </button>
          )}
        </div>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Status Penyimpanan Lokal</h2>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isOnline
                ? 'bg-success-soft text-success'
                : 'bg-warning-soft text-warning'
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="h-3 w-3" />
                Online
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                Offline
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <HardDrive className="h-4 w-4 text-accent" />
          <span>
            {books?.length ?? 0} buku • {sessions?.length ?? 0} sesi •{' '}
            {notes?.length ?? 0} catatan/kutipan
            {storageInfo ? ` (${storageInfo})` : ''}
          </span>
        </div>
      </section>

      <ConfirmModal
        open={pullConfirmOpen}
        onClose={() => setPullConfirmOpen(false)}
        onConfirm={handleConfirmPull}
        title="Ambil Data dari Cloud?"
        message="Data lokal di perangkat ini akan diganti dengan data terbaru yang tersimpan di cloud."
        confirmLabel="Ambil & Timpa Lokal"
      />

      <ConfirmModal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        onConfirm={handleConfirmImport}
        title="Pulihkan Cadangan?"
        message={
          pendingBackup
            ? `File berisi ${pendingBackup.data.books.length} buku, ${pendingBackup.data.sessions.length} sesi, dan ${pendingBackup.data.notes.length} catatan.`
            : ''
        }
        confirmLabel="Pulihkan"
        isLoading={importing}
      >
        <div className="space-y-2 rounded-xl border border-line bg-elevated p-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="radio"
              name="import-mode"
              checked={importMode === 'replace'}
              onChange={() => setImportMode('replace')}
            />
            <span className="font-medium text-ink">
              Timpa semua data saat ini (disarankan)
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="radio"
              name="import-mode"
              checked={importMode === 'merge'}
              onChange={() => setImportMode('merge')}
            />
            <span className="font-medium text-ink">
              Gabungkan dengan data yang ada
            </span>
          </label>
        </div>
      </ConfirmModal>
    </div>
  );
}
