import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sun,
  Moon,
  Monitor,
  Upload,
  FileText,
  KeyRound,
  RefreshCw,
  LogOut,
  UserCheck,
  Smartphone,
  CheckCircle2,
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
      ? 'Offline — perubahan akan otomatis dikirim saat online'
      : syncError
        ? syncError
        : pendingSync
          ? 'Menunggu sinkronisasi...'
          : lastSyncedAt
            ? `Sinkronisasi otomatis aktif • ${formatDateTimeId(lastSyncedAt)}`
            : 'Sinkronisasi otomatis aktif';

  return (
    <div className="space-y-4 px-4 pt-4">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-ink">Pengaturan</h1>
        <p className="text-xs text-ink-secondary">
          Akun cloud, instalasi aplikasi, tampilan, dan ekspor catatan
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
          <div className="space-y-2.5">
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
              </div>
              <button
                type="button"
                aria-label="Sinkronkan sekarang"
                disabled={!isOnline || syncing}
                onClick={() => void syncNow()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-ink-secondary transition hover:bg-muted hover:text-ink disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                aria-label="Keluar"
                onClick={() => void logout()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-ink-secondary transition hover:bg-danger-soft hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            <p
              className={`text-[11px] ${
                syncError ? 'font-medium text-danger' : 'text-ink-muted'
              }`}
            >
              {syncStatusText}
            </p>
          </div>
        ) : !isOnline ? (
          <p className="text-xs text-ink-secondary">
            Mode offline — login Google dan sinkronisasi cloud tersedia saat online.
          </p>
        ) : !backendAvailable ? (
          <p className="text-xs text-ink-secondary">
            Server sinkronisasi belum terjangkau saat ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-ink-secondary">
              Masuk dengan Google agar seluruh buku, sesi baca, dan catatan otomatis
              tersimpan di PostgreSQL dan sinkron antar perangkat.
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
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-bold text-ink">Aplikasi (PWA)</h2>
          </div>
          {isInstalled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
              <CheckCircle2 className="h-3 w-3" />
              Terpasang
            </span>
          )}
        </div>

        {isInstalled ? (
          <p className="text-xs text-ink-secondary">
            Aplikasi sudah terpasang di perangkat ini dan siap dipakai offline.
          </p>
        ) : canInstall ? (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            <Smartphone className="h-4 w-4" />
            <span>Install Aplikasi</span>
          </button>
        ) : isIos ? (
          <p className="text-xs text-ink-secondary">
            Di Safari iOS: ketuk ikon <strong>Share</strong> lalu pilih{' '}
            <strong>Add to Home Screen</strong>.
          </p>
        ) : (
          <p className="text-xs text-ink-secondary">
            Buka menu browser lalu pilih <strong>Install App</strong> /{' '}
            <strong>Tambahkan ke Layar Utama</strong>.
          </p>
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
          <h2 className="text-sm font-bold text-ink">Impor Data (JSON — Sementara)</h2>
          <p className="text-xs text-ink-secondary">
            Pulihkan data dari file JSON lama. Data otomatis disinkronkan ke akun cloud.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-elevated px-3 text-xs font-semibold text-ink transition hover:bg-muted"
        >
          <Upload className="h-4 w-4" />
          <span>Pilih File JSON</span>
        </button>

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
            className="min-h-11 w-full min-w-0 flex-1 truncate rounded-xl border border-line bg-bg px-3 text-sm text-ink focus:border-accent focus:outline-none"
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
              pencarian memakai Open Library.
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
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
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
