import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Sun,
  BookOpen,
  Bookmark,
} from 'lucide-react';
import { db } from '../db/db';
import { useTimerContext } from '../context/TimerContext';
import { useWakeLock } from '../hooks/useWakeLock';
import { formatClock, formatPageDisplay } from '../utils/format';
import { BookCover } from '../components/BookCover';
import { EndSessionModal } from '../components/EndSessionModal';
import { ConfirmModal } from '../components/ConfirmModal';

export function TimerPage() {
  const [searchParams] = useSearchParams();
  const queryBookId = Number(searchParams.get('bookId')) || null;

  const books = useLiveQuery(
    () => db.books.orderBy('updatedAt').reverse().toArray(),
    [],
  );

  const { timerState, elapsedSeconds, start, pause, resume, clear } =
    useTimerContext();
  const wakeLock = useWakeLock();

  const [manualBookId, setManualBookId] = useState<number | null>(null);
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [wasRunningBeforeModal, setWasRunningBeforeModal] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const selectedBook = useMemo(() => {
    if (!books || books.length === 0) return null;

    if (timerState?.bookId) {
      const found = books.find((b) => b.id === timerState.bookId);
      if (found) return found;
    }

    if (manualBookId) {
      const found = books.find((b) => b.id === manualBookId);
      if (found) return found;
    }

    if (queryBookId) {
      const found = books.find((b) => b.id === queryBookId);
      if (found) return found;
    }

    return books.find((b) => b.status === 'reading') ?? books[0];
  }, [books, timerState?.bookId, manualBookId, queryBookId]);

  const isTimerForSelected = Boolean(
    timerState && selectedBook?.id && timerState.bookId === selectedBook.id,
  );
  const isRunning = Boolean(isTimerForSelected && timerState?.isRunning);
  const hasElapsed = Boolean(isTimerForSelected && elapsedSeconds > 0);

  function handleOpenEndModal() {
    if (!selectedBook) return;
    if (timerState?.isRunning) {
      setWasRunningBeforeModal(true);
      pause();
    } else {
      setWasRunningBeforeModal(false);
    }
    setEndModalOpen(true);
  }

  function handleCancelEndModal() {
    setEndModalOpen(false);
    if (wasRunningBeforeModal) {
      resume();
    }
  }

  function handleSessionSaved() {
    setEndModalOpen(false);
    setWasRunningBeforeModal(false);
    clear();
    void wakeLock.release();
  }

  function handleResetConfirm() {
    clear();
    setResetConfirmOpen(false);
    void wakeLock.release();
  }

  if (books === undefined) {
    return (
      <div className="space-y-4 p-4">
        <div className="h-24 animate-pulse rounded-2xl bg-elevated" />
        <div className="h-56 animate-pulse rounded-2xl bg-elevated" />
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="px-4 pt-6">
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-card p-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="text-base font-semibold text-ink">Belum ada buku</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Tambahkan buku di tab Perpustakaan terlebih dahulu sebelum memulai sesi baca.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            Ke Perpustakaan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-ink">Timer Baca</h1>
        <p className="text-xs text-ink-secondary">
          Tetap akurat meski layar terkunci atau berpindah aplikasi
        </p>
      </header>

      <div className="rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
        <label
          htmlFor="timer-book-select"
          className="mb-1.5 block text-xs font-medium text-ink-secondary"
        >
          Buku yang dibaca
        </label>
        <select
          id="timer-book-select"
          value={selectedBook?.id ?? ''}
          disabled={Boolean(timerState)}
          onChange={(e) => setManualBookId(Number(e.target.value))}
          className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-70"
        >
          {books.map((book) => (
            <option key={book.id} value={book.id}>
              {book.title} ({book.currentPage}/{book.totalPages} hal)
            </option>
          ))}
        </select>

        {timerState && (
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Selesaikan atau reset sesi aktif untuk mengganti buku.
          </p>
        )}

        {selectedBook && (
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-elevated p-2.5">
            <BookCover
              title={selectedBook.title}
              coverUrl={selectedBook.coverUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {selectedBook.title}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                <Bookmark className="h-3 w-3 shrink-0 text-accent" />
                <span>
                  Terakhir: Hal.{' '}
                  {formatPageDisplay(selectedBook.currentPage, selectedBook.currentPageLabel)}
                  {selectedBook.currentLine ? ` • Baris ${selectedBook.currentLine}` : ''}
                </span>
              </div>
              {selectedBook.lastSnippet && (
                <p className="mt-0.5 truncate text-[11px] italic text-ink-muted">
                  “{selectedBook.lastSnippet}”
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <section className="flex flex-col items-center rounded-2xl border border-line bg-card px-4 py-8 text-center shadow-2xs">
        <span
          className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            isRunning
              ? 'bg-success-soft text-success'
              : hasElapsed
                ? 'bg-warning-soft text-warning'
                : 'bg-elevated text-ink-secondary'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isRunning
                ? 'animate-pulse bg-success'
                : hasElapsed
                  ? 'bg-warning'
                  : 'bg-ink-muted'
            }`}
          />
          {isRunning ? 'Sedang Membaca' : hasElapsed ? 'Dijeda' : 'Siap Mulai'}
        </span>

        <div
          data-testid="timer-clock"
          className="my-2 font-mono text-5xl font-bold tracking-tight text-ink tabular-nums"
        >
          {formatClock(isTimerForSelected ? elapsedSeconds : 0)}
        </div>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          {!isTimerForSelected ? (
            <button
              type="button"
              onClick={() => selectedBook?.id && start(selectedBook.id)}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Mulai Membaca</span>
            </button>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {isRunning ? (
                  <button
                    type="button"
                    onClick={pause}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-elevated px-4 text-sm font-semibold text-ink transition hover:bg-muted"
                  >
                    <Pause className="h-4 w-4" />
                    <span>Jeda</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resume}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Lanjutkan</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenEndModal}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-success px-4 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>Selesai & Simpan</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-ink-muted transition hover:bg-elevated hover:text-danger"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Timer</span>
              </button>
            </>
          )}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              wakeLock.isActive
                ? 'bg-accent-soft text-accent'
                : 'bg-elevated text-ink-secondary'
            }`}
          >
            <Sun className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Layar Tetap Menyala</p>
            <p className="text-xs text-ink-secondary">
              {!wakeLock.isSupported
                ? 'Tidak didukung di browser ini'
                : wakeLock.error
                  ? wakeLock.error
                  : wakeLock.isActive
                    ? 'Aktif — layar tidak akan meredup'
                    : 'Cegah layar terkunci saat membaca'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={wakeLock.isEnabled}
          disabled={!wakeLock.isSupported}
          onClick={() => void wakeLock.toggle()}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-40 ${
            wakeLock.isEnabled ? 'bg-accent' : 'bg-muted'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition ${
              wakeLock.isEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
          <span className="sr-only">Aktifkan layar tetap menyala</span>
        </button>
      </div>

      {selectedBook && timerState && (
        <EndSessionModal
          open={endModalOpen}
          onClose={handleCancelEndModal}
          onSaved={handleSessionSaved}
          book={selectedBook}
          elapsedSeconds={elapsedSeconds}
          sessionStartedAt={timerState.sessionStartedAt}
        />
      )}

      <ConfirmModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetConfirm}
        title="Reset Timer?"
        message="Waktu baca yang sedang berjalan akan dihapus tanpa disimpan ke riwayat sesi."
        confirmLabel="Reset"
        destructive
      />
    </div>
  );
}
