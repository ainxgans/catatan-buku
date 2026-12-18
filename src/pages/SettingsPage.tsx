import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sun,
  Moon,
  Monitor,
  FileText,
  RefreshCw,
  LogOut,
  Smartphone,
  ChevronDown,
} from 'lucide-react';
import { db } from '../db/db';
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
    { value: 'system', label: 'Sistem', icon: Monitor },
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
        <h1 className="font-serif text-[clamp(2rem,4vw,2.625rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
          Pengaturan
        </h1>
      </header>

      <div className="divide-y divide-line border-t border-line">
        <section className="grid grid-cols-1 gap-4 py-7 md:grid-cols-[15rem_1fr] md:gap-8">
          <div className="space-y-1">
            <h2 className="font-serif text-[20px] font-medium text-ink">
              Akun &amp; sinkronisasi
            </h2>
            <p className="text-[15px] text-ink-secondary">
              Simpan dan sinkronkan seluruh buku, sesi, serta catatan antar perangkat.
            </p>
          </div>

          <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
            {authLoading ? (
              <div className="h-12 animate-pulse rounded-lg bg-elevated" />
            ) : user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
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
                    <p className="truncate text-[15px] font-medium text-ink">
                      {user.name}
                    </p>
                    <p className="truncate text-[13px] text-ink-secondary">
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Sinkronkan sekarang"
                    disabled={!isOnline || syncing}
                    onClick={() => void syncNow()}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-bg text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    aria-label="Keluar"
                    onClick={() => void logout()}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-bg text-ink-secondary transition-colors duration-200 ease-out hover:bg-danger-soft hover:text-danger"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
                <p
                  className={`text-[13px] ${
                    syncError ? 'font-medium text-danger' : 'text-ink-muted'
                  }`}
                >
                  <span className="font-medium text-success">Terhubung</span>
                  {' · '}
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
                  Masuk dengan Google agar seluruh buku, sesi baca, dan catatan
                  otomatis tersimpan ke cloud.
                </p>
                <a
                  href={getGoogleLoginUrl()}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
                >
                  Masuk dengan Google
                </a>
              </div>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-7 md:grid-cols-[15rem_1fr] md:gap-8">
          <div className="space-y-1">
            <h2 className="font-serif text-[20px] font-medium text-ink">Tampilan</h2>
            <p className="text-[15px] text-ink-secondary">
              Pilih mode warna yang paling nyaman untuk membaca.
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl border border-line bg-card p-4 sm:p-5">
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
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            {preference === 'system' && (
              <p className="text-[13px] text-ink-muted">
                Mengikuti perangkat: {systemPrefersDark ? 'Gelap' : 'Terang'}
              </p>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-7 md:grid-cols-[15rem_1fr] md:gap-8">
          <div className="space-y-1">
            <h2 className="font-serif text-[20px] font-medium text-ink">
              Aplikasi (PWA)
            </h2>
            <p className="text-[15px] text-ink-secondary">
              Pasang di perangkat untuk akses cepat dan dukungan penuh saat offline.
            </p>
          </div>

          <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
            {isInstalled ? (
              <p className="text-[15px] text-ink-secondary">
                <span className="font-medium text-success">Terpasang</span> — aplikasi
                siap dipakai kapan saja, termasuk offline.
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
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-7 md:grid-cols-[15rem_1fr] md:gap-8">
          <div className="space-y-1">
            <h2 className="font-serif text-[20px] font-medium text-ink">
              Ekspor catatan
            </h2>
            <p className="text-[15px] text-ink-secondary">
              Unduh catatan bab dan kutipan dalam format Markdown (.md).
            </p>
          </div>

          <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <select
                  aria-label="Pilih buku untuk ekspor Markdown"
                  value={mdBookId}
                  onChange={(e) => setMdBookId(e.target.value)}
                  className="min-h-11 w-full appearance-none truncate rounded-lg border border-line bg-bg pl-3 pr-9 text-[15px] text-ink focus:border-accent focus:outline-none"
                >
                  <option value="all">Semua buku</option>
                  {(books ?? []).map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
              </div>

              <button
                type="button"
                onClick={handleExportMarkdown}
                disabled={!books || books.length === 0}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-line bg-bg px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                <span>Unduh .md</span>
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 py-7 md:grid-cols-[15rem_1fr] md:gap-8">
          <div className="space-y-1">
            <h2 className="font-serif text-[20px] font-medium text-ink">
              Pencarian buku
            </h2>
            <p className="text-[15px] text-ink-secondary">
              Opsional: API key Google Books untuk katalog buku Indonesia yang lebih
              lengkap.
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl border border-line bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="password"
                aria-label="Google Books API Key"
                value={googleApiKey}
                onChange={(e) => setGoogleApiKey(e.target.value)}
                placeholder="AIza..."
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={handleSaveGoogleApiKey}
                  className="min-h-11 flex-1 rounded-lg border border-line bg-bg px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated sm:flex-initial"
                >
                  Simpan
                </button>
                {hasSavedApiKey && (
                  <button
                    type="button"
                    onClick={handleClearGoogleApiKey}
                    className="min-h-11 rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink-secondary transition-colors duration-200 ease-out hover:bg-danger-soft hover:text-danger"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
            <p className="text-[13px] text-ink-muted">
              Tanpa key, pencarian tetap berjalan menggunakan Open Library.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
