import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sun,
  Moon,
  Monitor,
  Upload,
  FileText,
  RefreshCw,
  LogOut,
  Smartphone,
} from 'lucide-react';
import { db } from '../db/db';
import {
  importBackupData,
  validateBackupFile,
  type BackupPayload,
} from '../db/backup';
import { useTheme, type ThemePreference } from '../hooks/useTheme';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePwaInstall } from '../hooks/usePwaInstall';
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
  const { canInstall, isInstalled, isIos, promptInstall } = usePwaInstall();
  const { showToast } = useToast();
  const {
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
  } = useAuthSync();

  const books = useLiveQuery(() => db.books.toArray(), []);
  const notes = useLiveQuery(() => db.notes.toArray(), []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [importing, setImporting] = useState(false);

  const [mdBookId, setMdBookId] = useState<string>('all');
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
      setPendingBackup(null);
      if (user && isOnline) {
        await syncNow();
      } else {
        showToast('Data berhasil diimpor');
      }
    } catch {
      showToast('Gagal memulihkan data cadangan', 'error');
    } finally {
      setImporting(false);
    }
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

  const syncStatusText = syncing
    ? 'Menyinkronkan ke cloud...'
    : !isOnline
      ? 'Offline, perubahan akan otomatis dikirim saat online'
      : syncError
        ? syncError
        : pendingSync
          ? 'Menunggu sinkronisasi...'
          : lastSyncedAt
            ? `Sinkronisasi otomatis aktif · ${formatDateTimeId(lastSyncedAt)}`
            : 'Sinkronisasi otomatis aktif';

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-[2rem] font-medium leading-[1.08] tracking-[-0.03em] text-ink">
          Pengaturan
        </h1>
      </header>

      <section className="space-y-4 border-t border-line py-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-ink">Akun &amp; sinkronisasi</h2>
          {user && (
            <span className="text-[13px] font-medium text-success">Terhubung</span>
          )}
        </div>

        {authLoading ? (
          <div className="h-12 animate-pulse rounded-lg bg-elevated" />
        ) : user ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 py-1">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 shrink-0 rounded-full border border-line object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-elevated text-[13px] font-semibold text-ink">
                  {user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{user.name}</p>
                <p className="truncate text-[13px] text-ink-secondary">{user.email}</p>
              </div>
              <button
                type="button"
                aria-label="Sinkronkan sekarang"
                disabled={!isOnline || syncing}
                onClick={() => void syncNow()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                aria-label="Keluar"
                onClick={() => void logout()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-ink-secondary transition-colors duration-200 ease-out hover:bg-danger-soft hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            <p
              className={`text-[13px] ${
                syncError ? 'font-medium text-danger' : 'text-ink-muted'
              }`}
            >
              {syncStatusText}
            </p>
          </div>
        ) : !isOnline ? (
          <p className="text-[15px] text-ink-secondary">
            Mode offline, login Google dan sinkronisasi cloud tersedia saat online.
          </p>
        ) : !backendAvailable ? (
          <p className="text-[15px] text-ink-secondary">
            Server sinkronisasi belum terjangkau saat ini.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="max-w-[65ch] text-[15px] text-ink-secondary">
              Masuk dengan Google agar seluruh buku, sesi baca, dan catatan otomatis
              tersimpan dan sinkron antar perangkat.
            </p>
            <a
              href={getGoogleLoginUrl()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              Masuk dengan Google
            </a>
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-line py-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-ink">Aplikasi (PWA)</h2>
          {isInstalled && (
            <span className="text-[13px] font-medium text-success">Terpasang</span>
          )}
        </div>

        {isInstalled ? (
          <p className="text-[15px] text-ink-secondary">
            Aplikasi sudah terpasang di perangkat ini dan siap dipakai offline.
          </p>
        ) : canInstall ? (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
          >
            <Smartphone className="h-4 w-4" />
            <span>Install aplikasi</span>
          </button>
        ) : isIos ? (
          <p className="text-[15px] text-ink-secondary">
            Di Safari iOS: ketuk ikon <strong>Share</strong> lalu pilih{' '}
            <strong>Add to Home Screen</strong>.
          </p>
        ) : (
          <p className="text-[15px] text-ink-secondary">
            Buka menu browser lalu pilih <strong>Install App</strong> atau{' '}
            <strong>Tambahkan ke Layar Utama</strong>.
          </p>
        )}
      </section>

      <section className="space-y-4 border-t border-line py-6">
        <h2 className="text-[18px] font-semibold text-ink">Tampilan</h2>
        <div
          role="group"
          aria-label="Pilih tema tampilan"
          className="grid grid-cols-3 rounded-lg bg-elevated p-1"
        >
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(value)}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors duration-200 ease-out ${
                  active
                    ? 'bg-card text-ink shadow-2xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4 border-t border-line py-6">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-ink">
            Impor data (JSON, sementara)
          </h2>
          <p className="text-[15px] text-ink-secondary">
            Pulihkan data dari file JSON lama. Data otomatis disinkronkan ke akun cloud.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-card px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
        >
          <Upload className="h-4 w-4" />
          <span>Pilih file JSON</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
      </section>

      <section className="space-y-4 border-t border-line py-6">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-ink">
            Ekspor catatan (Markdown)
          </h2>
          <p className="text-[15px] text-ink-secondary">
            Unduh catatan bab dan kutipan dalam format .md yang rapi.
          </p>
        </div>

        <div className="flex gap-2.5">
          <select
            aria-label="Pilih buku untuk ekspor Markdown"
            value={mdBookId}
            onChange={(e) => setMdBookId(e.target.value)}
            className="min-h-11 w-full min-w-0 flex-1 truncate rounded-lg border border-line bg-card px-3 text-[15px] text-ink focus:border-accent focus:outline-none"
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
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line bg-card px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            <span>Unduh .md</span>
          </button>
        </div>
      </section>

      <section className="space-y-4 border-t border-line py-6">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-ink">
            Pencarian buku (Google Books API)
          </h2>
          <p className="max-w-[65ch] text-[15px] text-ink-secondary">
            Opsional: Google Books mewajibkan API key gratis (Google Cloud Console →
            Books API) untuk katalog buku Indonesia yang lebih lengkap. Tanpa key,
            pencarian memakai Open Library.
          </p>
        </div>

        <div className="flex gap-2.5">
          <input
            type="password"
            aria-label="Google Books API Key"
            value={googleApiKey}
            onChange={(e) => setGoogleApiKey(e.target.value)}
            placeholder="AIza..."
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveGoogleApiKey}
            className="min-h-11 shrink-0 rounded-lg border border-line bg-card px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
          >
            Simpan
          </button>
          {hasSavedApiKey && (
            <button
              type="button"
              onClick={handleClearGoogleApiKey}
              className="min-h-11 shrink-0 rounded-lg border border-line bg-card px-3 text-[15px] font-medium text-ink-secondary transition-colors duration-200 ease-out hover:bg-danger-soft hover:text-danger"
            >
              Hapus
            </button>
          )}
        </div>
      </section>

      <ConfirmModal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        onConfirm={handleConfirmImport}
        title="Impor Data JSON?"
        message={
          pendingBackup
            ? `File berisi ${pendingBackup.data.books.length} buku, ${pendingBackup.data.sessions.length} sesi, dan ${pendingBackup.data.notes.length} catatan.`
            : ''
        }
        confirmLabel="Impor"
        isLoading={importing}
      >
        <div className="space-y-2 border-y border-line py-3 text-[13px]">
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
