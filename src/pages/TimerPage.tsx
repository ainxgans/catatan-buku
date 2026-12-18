import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play, Pause, Square, RotateCcw, ChevronDown } from 'lucide-react';
import { db } from '../db/db';
import { useTimerContext } from '../context/TimerContext';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  calculateProgressPercent,
  formatClock,
  formatDurationHuman,
  formatPageDisplay,
  toLocalDateKey,
} from '../utils/format';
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
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);

  const { timerState, elapsedSeconds, start, pause, resume, clear } =
    useTimerContext();
  const wakeLock = useWakeLock();

  const [manualBookId, setManualBookId] = useState<number | null>(null);
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [wasRunningBeforeModal, setWasRunningBeforeModal] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const todaySeconds = useMemo(() => {
    if (!sessions) return 0;
    const todayKey = toLocalDateKey(Date.now());
    let total = 0;
    for (const s of sessions) {
      if (toLocalDateKey(s.startedAt) === todayKey) {
        total += Math.max(0, s.durationSeconds);
      }
    }
    return total;
  }, [sessions]);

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

  const startedTimeText = useMemo(() => {
    if (!isTimerForSelected || !timerState?.sessionStartedAt) return null;
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timerState.sessionStartedAt));
  }, [isTimerForSelected, timerState?.sessionStartedAt]);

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
      <div className="space-y-6">
        <div className="h-10 w-40 animate-pulse rounded-lg bg-elevated" />
        <div className="h-24 animate-pulse rounded-xl bg-elevated" />
        <div className="h-56 animate-pulse rounded-2xl bg-elevated" />
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="font-serif text-[clamp(2rem,4vw,2.625rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
          Timer baca
        </h1>
        <div className="border-t border-line py-16 text-center">
          <p className="text-[15px] font-medium text-ink">Belum ada buku</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[15px] text-ink-secondary">
            Tambahkan buku di Perpustakaan terlebih dahulu sebelum memulai sesi baca.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
          >
            Ke Perpustakaan
          </Link>
        </div>
      </div>
    );
  }

  const selectedPercent = selectedBook
    ? calculateProgressPercent(selectedBook.currentPage, selectedBook.totalPages)
    : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif text-[clamp(2rem,4vw,2.625rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
          Timer baca
        </h1>
        <p className="text-[13px] text-ink-muted tabular-nums">
          Hari ini: {formatDurationHuman(todaySeconds)}
        </p>
      </header>

      <div className="rounded-xl border border-line bg-card p-4">
        <div className="flex items-start gap-3.5">
          {selectedBook && (
            <BookCover
              title={selectedBook.title}
              coverUrl={selectedBook.coverUrl}
              size="sm"
            />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <label htmlFor="timer-book-select" className="sr-only">
              Buku yang dibaca
            </label>
            <div className="relative">
              <select
                id="timer-book-select"
                value={selectedBook?.id ?? ''}
                disabled={Boolean(timerState)}
                onChange={(e) => setManualBookId(Number(e.target.value))}
                className="min-h-11 w-full appearance-none rounded-lg border border-line bg-bg pl-3 pr-9 text-[15px] font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-70"
              >
                {books.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.title} ({book.currentPage}/{book.totalPages} hal)
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
            </div>

            {selectedBook && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[13px] text-ink-secondary tabular-nums">
                  <span className="truncate">
                    {selectedBook.author} · {selectedBook.currentPage}/
                    {selectedBook.totalPages} hal
                  </span>
                  <span className="shrink-0 font-medium text-ink">
                    {selectedPercent}%
                  </span>
                </div>
                <div className="h-[2px] w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                    style={{ width: `${selectedPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-0.5 text-[13px]">
                  <p className="truncate text-ink-muted tabular-nums">
                    Terakhir: Hal.{' '}
                    {formatPageDisplay(
                      selectedBook.currentPage,
                      selectedBook.currentPageLabel,
                    )}
                    {selectedBook.currentLine
                      ? ` · Baris ${selectedBook.currentLine}`
                      : ''}
                    {selectedBook.lastSnippet
                      ? ` · “${selectedBook.lastSnippet}”`
                      : ''}
                  </p>
                  {!timerState && (
                    <Link
                      to={`/book/${selectedBook.id}`}
                      className="shrink-0 font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover"
                    >
                      Detail buku
                    </Link>
                  )}
                </div>
              </div>
            )}

            {timerState && (
              <p className="text-[13px] text-ink-muted">
                Selesaikan atau reset sesi aktif untuk mengganti buku.
              </p>
            )}
          </div>
        </div>
      </div>

      <section
        className={`relative overflow-hidden rounded-2xl border bg-card px-6 py-12 text-center transition-colors duration-200 ease-out sm:py-16 ${
          isRunning ? 'border-accent/45' : 'border-line'
        }`}
      >
        {isRunning && (
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
        )}

        <p
          className={`text-[13px] font-medium ${
            isRunning
              ? 'text-accent'
              : hasElapsed
                ? 'text-warning'
                : 'text-ink-muted'
          }`}
        >
          {isRunning ? 'Sedang membaca' : hasElapsed ? 'Dijeda' : 'Siap mulai'}
        </p>

        <div
          data-testid="timer-clock"
          className="mt-3 font-serif text-[clamp(3.75rem,14vw,6.25rem)] font-normal leading-none tracking-[-0.04em] text-ink tabular-nums"
        >
          {formatClock(isTimerForSelected ? elapsedSeconds : 0)}
        </div>

        {startedTimeText && (
          <p className="mt-3 text-[13px] text-ink-muted tabular-nums">
            Dimulai pukul {startedTimeText}
          </p>
        )}

        <div className="mx-auto mt-10 flex w-full max-w-sm flex-col gap-3">
          {!isTimerForSelected ? (
            <button
              type="button"
              onClick={() => selectedBook?.id && start(selectedBook.id)}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mulai membaca</span>
            </button>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {isRunning ? (
                  <button
                    type="button"
                    onClick={pause}
                    className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated sm:px-4"
                  >
                    <Pause className="h-4 w-4 shrink-0" />
                    <span>Jeda</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resume}
                    className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-accent px-3 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover sm:px-4"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" />
                    <span>Lanjutkan</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenEndModal}
                  className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-success-solid px-2.5 text-[15px] font-medium text-white transition-opacity duration-200 ease-out hover:opacity-90 sm:px-4"
                >
                  <Square className="h-4 w-4 shrink-0 fill-current" />
                  <span>Selesai &amp; simpan</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium text-ink-muted transition-colors duration-200 ease-out hover:text-danger"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset timer</span>
              </button>
            </>
          )}
        </div>
      </section>

      <div className="flex items-center justify-between gap-4 border-t border-line py-4">
        <div>
          <p className="text-[15px] font-medium text-ink">Layar tetap menyala</p>
          <p className="text-[13px] text-ink-secondary">
            {!wakeLock.isSupported
              ? 'Tidak didukung di browser ini'
              : wakeLock.error
                ? wakeLock.error
                : wakeLock.isActive
                  ? 'Aktif, layar tidak akan meredup'
                  : 'Cegah layar terkunci saat membaca'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={wakeLock.isEnabled}
          disabled={!wakeLock.isSupported}
          onClick={() => void wakeLock.toggle()}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ease-out disabled:opacity-40 ${
            wakeLock.isEnabled ? 'bg-accent' : 'bg-muted'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200 ease-out ${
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
        title="Reset timer?"
        message="Waktu baca yang sedang berjalan akan dihapus tanpa disimpan ke riwayat sesi."
        confirmLabel="Reset"
        destructive
      />
    </div>
  );
}
