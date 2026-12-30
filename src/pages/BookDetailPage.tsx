import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Play,
  Plus,
  Search,
  Copy,
  Share2,
  ChevronDown,
} from 'lucide-react';
import {
  db,
  deleteBookCascade,
  deleteBookNote,
  deleteReadingSession,
  type BookNote,
  type NoteType,
} from '../db/db';
import { useToast } from '../context/ToastContext';
import {
  BOOK_STATUS_LABELS,
  calculatePagesPerHour,
  calculateProgressPercent,
  formatDateId,
  formatDateTimeId,
  formatDurationHuman,
  formatPageDisplay,
} from '../utils/format';
import { BookCover } from '../components/BookCover';
import { BookFormModal } from '../components/BookFormModal';
import { NoteFormModal } from '../components/NoteFormModal';
import { ShareQuoteModal } from '../components/ShareQuoteModal';
import { ManualSessionModal } from '../components/ManualSessionModal';
import { ConfirmModal } from '../components/ConfirmModal';

type DetailTab = 'notes' | 'quotes' | 'history';

export function BookDetailPage() {
  const { id } = useParams();
  const bookId = Number(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const book = useLiveQuery(
    () => (Number.isFinite(bookId) ? db.books.get(bookId) : undefined),
    [bookId],
  );
  const allNotes = useLiveQuery(
    () =>
      Number.isFinite(bookId)
        ? db.notes.where('bookId').equals(bookId).reverse().sortBy('createdAt')
        : [],
    [bookId],
  );
  const sessions = useLiveQuery(
    () =>
      Number.isFinite(bookId)
        ? db.sessions.where('bookId').equals(bookId).reverse().sortBy('startedAt')
        : [],
    [bookId],
  );

  const [activeTab, setActiveTab] = useState<DetailTab>('notes');
  const [noteSearch, setNoteSearch] = useState('');
  const [editBookOpen, setEditBookOpen] = useState(false);
  const [deleteBookOpen, setDeleteBookOpen] = useState(false);
  const [manualSessionOpen, setManualSessionOpen] = useState(false);

  const [noteModalState, setNoteModalState] = useState<{
    open: boolean;
    type: NoteType;
    note: BookNote | null;
  }>({ open: false, type: 'note', note: null });

  const [deleteNoteTarget, setDeleteNoteTarget] = useState<BookNote | null>(null);
  const [shareQuoteTarget, setShareQuoteTarget] = useState<BookNote | null>(null);
  const [deleteSessionId, setDeleteSessionId] = useState<number | null>(null);

  const notes = useMemo(
    () => (allNotes ?? []).filter((n) => n.type === 'note'),
    [allNotes],
  );
  const quotes = useMemo(
    () => (allNotes ?? []).filter((n) => n.type === 'quote'),
    [allNotes],
  );

  const totalDurationSeconds = useMemo(
    () => (sessions ?? []).reduce((sum, s) => sum + Math.max(0, s.durationSeconds), 0),
    [sessions],
  );

  const existingChapters = useMemo(() => {
    const set = new Set<string>();
    for (const item of allNotes ?? []) {
      if (item.chapter) set.add(item.chapter);
    }
    return Array.from(set);
  }, [allNotes]);

  const groupedNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    const filtered = q
      ? notes.filter(
          (n) =>
            n.content.toLowerCase().includes(q) ||
            n.chapter.toLowerCase().includes(q),
        )
      : notes;

    const map = new Map<string, BookNote[]>();
    for (const n of filtered) {
      const ch = n.chapter || 'Umum';
      const list = map.get(ch) ?? [];
      list.push(n);
      map.set(ch, list);
    }
    return Array.from(map.entries());
  }, [notes, noteSearch]);

  async function handleCopyQuote(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Kutipan disalin');
    } catch {
      showToast('Tidak dapat menyalin kutipan', 'error');
    }
  }

  async function handleDeleteBook() {
    if (!book?.id) return;
    await deleteBookCascade(book.id);
    showToast('Buku dan datanya dihapus');
    navigate('/');
  }

  async function handleDeleteNoteConfirm() {
    if (!deleteNoteTarget?.id) return;
    await deleteBookNote(deleteNoteTarget.id);
    showToast(
      deleteNoteTarget.type === 'quote' ? 'Kutipan dihapus' : 'Catatan dihapus',
    );
    setDeleteNoteTarget(null);
  }

  async function handleDeleteSessionConfirm() {
    if (!deleteSessionId) return;
    await deleteReadingSession(deleteSessionId);
    showToast('Riwayat sesi dihapus');
    setDeleteSessionId(null);
  }

  if (book === undefined) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-32 animate-pulse rounded-lg bg-elevated" />
        <div className="h-44 animate-pulse rounded-lg bg-elevated" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="py-16 text-center">
        <p className="text-[15px] font-medium text-ink">Buku tidak ditemukan.</p>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Perpustakaan</span>
        </Link>
      </div>
    );
  }

  const percent = calculateProgressPercent(book.currentPage, book.totalPages);
  const hasLastPosition =
    book.currentPage > 0 ||
    Boolean(book.currentPageLabel) ||
    Boolean(book.currentLine) ||
    Boolean(book.lastSnippet);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Perpustakaan</span>
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setEditBookOpen(true)}
            aria-label="Edit buku"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteBookOpen(true)}
            aria-label="Hapus buku"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary transition-colors duration-200 ease-out hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-start sm:gap-7">
        <BookCover title={book.title} coverUrl={book.coverUrl} size="lg" />

        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-1.5">
            <h1 className="font-serif text-[clamp(1.75rem,4vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink">
              {book.title}
            </h1>
            <p className="text-[15px] text-ink-secondary">{book.author}</p>
            <p className="text-[13px] text-ink-muted tabular-nums">
              {BOOK_STATUS_LABELS[book.status]} · {book.currentPage} / {book.totalPages} hal ·{' '}
              <span className="font-medium text-ink">{percent}%</span>
            </p>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>

          {hasLastPosition && (
            <div className="border-l-2 border-accent pl-3.5 text-[13px] text-ink-secondary">
              <p className="font-medium text-ink tabular-nums">
                Posisi terakhir: Hal.{' '}
                {formatPageDisplay(book.currentPage, book.currentPageLabel)}
                {book.currentLine ? ` · Baris ${book.currentLine}` : ''}
              </p>
              {book.lastSnippet && (
                <p className="mt-0.5 font-serif italic text-ink-muted">
                  “{book.lastSnippet}”
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={`/timer?bookId=${book.id}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{book.currentPage > 0 ? 'Lanjutkan baca' : 'Mulai baca'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setManualSessionOpen(true)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-card px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Catat manual</span>
            </button>

            {sessions && sessions.length > 0 && (
              <p className="text-[13px] text-ink-muted tabular-nums">
                Total {formatDurationHuman(totalDurationSeconds)} · {sessions.length} sesi
              </p>
            )}
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Detail buku"
        className="flex items-center gap-6 border-b border-line"
      >
        {(
          [
            { key: 'notes', label: 'Catatan', count: notes.length },
            { key: 'quotes', label: 'Kutipan', count: quotes.length },
            { key: 'history', label: 'Riwayat', count: sessions?.length ?? 0 },
          ] as const
        ).map(({ key, label, count }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(key)}
              className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 text-[15px] font-medium transition-colors duration-200 ease-out ${
                isActive
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              <span>{label}</span>
              <span className="text-[13px] text-ink-muted tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'notes' && (
        <section className="space-y-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Cari catatan atau bab..."
                className="min-h-11 w-full rounded-lg border border-line bg-card pl-9 pr-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setNoteModalState({ open: true, type: 'note', note: null })
              }
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah catatan</span>
            </button>
          </div>

          {groupedNotes.length === 0 ? (
            <p className="py-12 text-center text-[15px] text-ink-secondary">
              {noteSearch.trim()
                ? 'Tidak ada catatan yang cocok dengan pencarian.'
                : 'Belum ada catatan bab. Catat poin penting saat membaca.'}
            </p>
          ) : (
            <div className="divide-y divide-line border-t border-line">
              {groupedNotes.map(([chapter, chapterNotes]) => (
                <details key={chapter} open className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 py-3.5 font-serif text-[20px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                    <span className="flex items-baseline gap-2.5">
                      <span>{chapter}</span>
                      <span className="font-sans text-[13px] font-normal text-ink-muted tabular-nums">
                        {chapterNotes.length}
                      </span>
                    </span>
                    <ChevronDown className="h-4 w-4 text-ink-muted transition-transform duration-200 ease-out group-open:rotate-180" />
                  </summary>
                  <div className="divide-y divide-line pb-4">
                    {chapterNotes.map((n) => (
                      <article key={n.id} className="space-y-2 py-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] text-ink-muted tabular-nums">
                            {n.pageLabel || n.pageNumber
                              ? `Hal. ${n.pageLabel ?? n.pageNumber} · `
                              : ''}
                            {formatDateId(n.createdAt)}
                          </p>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Edit catatan"
                              onClick={() =>
                                setNoteModalState({ open: true, type: 'note', note: n })
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-elevated hover:text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Hapus catatan"
                              onClick={() => setDeleteNoteTarget(n)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="max-w-[65ch] whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
                          {n.content}
                        </p>
                      </article>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'quotes' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-ink-muted tabular-nums">
              {quotes.length} kutipan tersimpan
            </p>
            <button
              type="button"
              onClick={() =>
                setNoteModalState({ open: true, type: 'quote', note: null })
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah kutipan</span>
            </button>
          </div>

          {quotes.length === 0 ? (
            <p className="py-12 text-center text-[15px] text-ink-secondary">
              Belum ada kutipan tersimpan untuk buku ini.
            </p>
          ) : (
            <div className="divide-y divide-line border-t border-line">
              {quotes.map((q) => (
                <article key={q.id} className="py-6">
                  <div className="border-l-2 border-accent/55 pl-4 sm:pl-5">
                    <blockquote className="max-w-[65ch] whitespace-pre-wrap font-serif text-[20px] italic leading-[1.6] text-ink">
                      “{q.content}”
                    </blockquote>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-[13px] text-ink-secondary">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      {(q.pageLabel || q.pageNumber) && (
                        <span className="font-medium text-ink">
                          Hal. {q.pageLabel ?? q.pageNumber}
                        </span>
                      )}
                      {q.chapter && (
                        <span className="text-ink-muted">
                          {q.pageLabel || q.pageNumber ? '· ' : ''}
                          {q.chapter}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Bagikan kutipan"
                        onClick={() => setShareQuoteTarget(q)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-elevated hover:text-ink"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Salin kutipan"
                        onClick={() => void handleCopyQuote(q.content)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-elevated hover:text-ink"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Edit kutipan"
                        onClick={() =>
                          setNoteModalState({ open: true, type: 'quote', note: q })
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-elevated hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus kutipan"
                        onClick={() => setDeleteNoteTarget(q)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'history' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-ink-muted tabular-nums">
              {sessions?.length ?? 0} sesi tercatat
            </p>
            <button
              type="button"
              onClick={() => setManualSessionOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Catat manual</span>
            </button>
          </div>

          {!sessions || sessions.length === 0 ? (
            <p className="py-12 text-center text-[15px] text-ink-secondary">
              Belum ada riwayat sesi baca untuk buku ini.
            </p>
          ) : (
            <div className="divide-y divide-line border-t border-line">
              {sessions.map((s) => {
                const pagesDelta = Math.max(0, s.endPage - s.startPage);
                const speed = calculatePagesPerHour(pagesDelta, s.durationSeconds);
                return (
                  <article
                    key={s.id}
                    className="flex items-start justify-between gap-4 py-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[13px] text-ink-muted">
                        {formatDateTimeId(s.startedAt)}
                      </p>
                      <p className="text-[15px] font-medium text-ink tabular-nums">
                        Hal. {formatPageDisplay(s.startPage, s.startPageLabel)} →{' '}
                        {formatPageDisplay(s.endPage, s.endPageLabel)}{' '}
                        <span className="text-success">(+{pagesDelta} hal)</span>
                      </p>
                      <p className="text-[13px] text-ink-secondary tabular-nums">
                        Durasi {formatDurationHuman(s.durationSeconds)} · Kecepatan{' '}
                        {speed !== null ? `${speed.toFixed(1)} hal/jam` : '-'}
                        {s.endLine ? ` · Baris ${s.endLine}` : ''}
                      </p>
                      {s.endSnippet && (
                        <p className="truncate text-[13px] italic text-ink-muted">
                          “{s.endSnippet}”
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label="Hapus sesi"
                      onClick={() => s.id && setDeleteSessionId(s.id)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 ease-out hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <BookFormModal
        open={editBookOpen}
        onClose={() => setEditBookOpen(false)}
        book={book}
      />

      {book.id && (
        <NoteFormModal
          open={noteModalState.open}
          onClose={() =>
            setNoteModalState((prev) => ({ ...prev, open: false, note: null }))
          }
          bookId={book.id}
          type={noteModalState.type}
          note={noteModalState.note}
          existingChapters={existingChapters}
          defaultPage={book.currentPage}
          defaultPageLabel={book.currentPageLabel}
        />
      )}

      <ConfirmModal
        open={deleteBookOpen}
        onClose={() => setDeleteBookOpen(false)}
        onConfirm={handleDeleteBook}
        title="Hapus buku?"
        message={`Buku "${book.title}" beserta semua catatan, kutipan, dan riwayat sesinya akan dihapus permanen.`}
        confirmLabel="Hapus buku"
        destructive
      />

      <ConfirmModal
        open={Boolean(deleteNoteTarget)}
        onClose={() => setDeleteNoteTarget(null)}
        onConfirm={handleDeleteNoteConfirm}
        title={
          deleteNoteTarget?.type === 'quote' ? 'Hapus kutipan?' : 'Hapus catatan?'
        }
        message="Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        destructive
      />

      <ConfirmModal
        open={Boolean(deleteSessionId)}
        onClose={() => setDeleteSessionId(null)}
        onConfirm={handleDeleteSessionConfirm}
        title="Hapus riwayat sesi?"
        message="Sesi ini akan dihapus dari statistik dan riwayat buku."
        confirmLabel="Hapus"
        destructive
      />

      <ShareQuoteModal
        open={Boolean(shareQuoteTarget)}
        onClose={() => setShareQuoteTarget(null)}
        book={book}
        quote={shareQuoteTarget}
      />

      <ManualSessionModal
        open={manualSessionOpen}
        onClose={() => setManualSessionOpen(false)}
        book={book}
      />
    </div>
  );
}
