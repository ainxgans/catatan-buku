import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Play,
  Bookmark,
  Plus,
  Search,
  Copy,
  ChevronDown,
  FileText,
  Quote,
  History,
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

  const [noteModalState, setNoteModalState] = useState<{
    open: boolean;
    type: NoteType;
    note: BookNote | null;
  }>({ open: false, type: 'note', note: null });

  const [deleteNoteTarget, setDeleteNoteTarget] = useState<BookNote | null>(null);
  const [deleteSessionId, setDeleteSessionId] = useState<number | null>(null);

  const notes = useMemo(
    () => (allNotes ?? []).filter((n) => n.type === 'note'),
    [allNotes],
  );
  const quotes = useMemo(
    () => (allNotes ?? []).filter((n) => n.type === 'quote'),
    [allNotes],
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
      <div className="space-y-4 p-4">
        <div className="h-10 w-32 animate-pulse rounded-xl bg-elevated" />
        <div className="h-44 animate-pulse rounded-2xl bg-elevated" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="px-4 pt-6 text-center">
        <p className="text-sm font-semibold text-ink">Buku tidak ditemukan.</p>
        <Link
          to="/"
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Perpustakaan</span>
        </Link>
      </div>
    );
  }

  const percent = calculateProgressPercent(book.currentPage, book.totalPages);

  return (
    <div className="space-y-4 px-4 pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-ink-secondary transition hover:bg-elevated hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Buku</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditBookOpen(true)}
            aria-label="Edit buku"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-ink-secondary transition hover:bg-elevated hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteBookOpen(true)}
            aria-label="Hapus buku"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-danger transition hover:bg-danger-soft"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div className="flex gap-3.5">
          <BookCover title={book.title} coverUrl={book.coverUrl} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              {BOOK_STATUS_LABELS[book.status]}
            </span>
            <h1 className="text-lg font-bold leading-snug text-ink">{book.title}</h1>
            <p className="text-xs text-ink-secondary">{book.author}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-secondary tabular-nums">
              {book.currentPage} / {book.totalPages} halaman
            </span>
            <span className="font-bold text-accent tabular-nums">{percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {(book.currentPage > 0 ||
          Boolean(book.currentPageLabel) ||
          book.currentLine ||
          book.lastSnippet) && (
          <div className="rounded-xl bg-elevated p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <Bookmark className="h-3.5 w-3.5 text-accent" />
              <span>
                Posisi Terakhir: Hal. {formatPageDisplay(book.currentPage, book.currentPageLabel)}
                {book.currentLine ? ` • Baris ${book.currentLine}` : ''}
              </span>
            </div>
            {book.lastSnippet && (
              <p className="mt-1 italic text-ink-secondary">“{book.lastSnippet}”</p>
            )}
          </div>
        )}

        <Link
          to={`/timer?bookId=${book.id}`}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Mulai Baca</span>
        </Link>
      </section>

      <div
        role="tablist"
        aria-label="Detail buku"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-card p-1.5"
      >
        {(
          [
            { key: 'notes', label: 'Catatan', count: notes.length, icon: FileText },
            { key: 'quotes', label: 'Kutipan', count: quotes.length, icon: Quote },
            {
              key: 'history',
              label: 'Riwayat',
              count: sessions?.length ?? 0,
              icon: History,
            },
          ] as const
        ).map(({ key, label, count, icon: Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(key)}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold transition ${
                isActive
                  ? 'bg-accent text-accent-ink shadow-2xs'
                  : 'text-ink-secondary hover:bg-elevated'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  isActive ? 'bg-white/20 text-accent-ink' : 'bg-elevated text-ink-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'notes' && (
        <section className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Cari catatan atau bab..."
                className="min-h-11 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setNoteModalState({ open: true, type: 'note', note: null })
              }
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Catatan</span>
            </button>
          </div>

          {groupedNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center text-xs text-ink-secondary">
              {noteSearch.trim()
                ? 'Tidak ada catatan yang cocok dengan pencarian.'
                : 'Belum ada catatan bab. Catat poin penting saat membaca.'}
            </div>
          ) : (
            <div className="space-y-3">
              {groupedNotes.map(([chapter, chapterNotes]) => (
                <details
                  key={chapter}
                  open
                  className="group overflow-hidden rounded-2xl border border-line bg-card"
                >
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 bg-elevated px-3.5 py-2.5 text-sm font-semibold text-ink">
                    <span className="flex items-center gap-2">
                      <span>{chapter}</span>
                      <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-ink-secondary tabular-nums">
                        {chapterNotes.length}
                      </span>
                    </span>
                    <ChevronDown className="h-4 w-4 text-ink-muted transition group-open:rotate-180" />
                  </summary>
                  <div className="divide-y divide-line">
                    {chapterNotes.map((n) => (
                      <article key={n.id} className="space-y-2 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                            {(n.pageLabel || n.pageNumber) && (
                              <span className="rounded-md bg-accent-soft px-2 py-0.5 font-semibold text-accent tabular-nums">
                                Hal. {n.pageLabel ?? n.pageNumber}
                              </span>
                            )}
                            <span>{formatDateId(n.createdAt)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Edit catatan"
                              onClick={() =>
                                setNoteModalState({ open: true, type: 'note', note: n })
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Hapus catatan"
                              onClick={() => setDeleteNoteTarget(n)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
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
        <section className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setNoteModalState({ open: true, type: 'quote', note: null })
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Kutipan</span>
            </button>
          </div>

          {quotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center text-xs text-ink-secondary">
              Belum ada kutipan tersimpan untuk buku ini.
            </div>
          ) : (
            <div className="space-y-3">
              {quotes.map((q) => (
                <article
                  key={q.id}
                  className="rounded-2xl border border-line border-l-4 border-l-accent bg-card p-4 shadow-2xs"
                >
                  <blockquote className="whitespace-pre-wrap font-serif text-[15px] italic leading-relaxed text-ink">
                    “{q.content}”
                  </blockquote>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs text-ink-secondary">
                    <div className="flex flex-wrap items-center gap-2">
                      {(q.pageLabel || q.pageNumber) && (
                        <span className="font-semibold text-accent tabular-nums">
                          Hal. {q.pageLabel ?? q.pageNumber}
                        </span>
                      )}
                      {q.chapter && <span>• {q.chapter}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Salin kutipan"
                        onClick={() => void handleCopyQuote(q.content)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Edit kutipan"
                        onClick={() =>
                          setNoteModalState({ open: true, type: 'quote', note: q })
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus kutipan"
                        onClick={() => setDeleteNoteTarget(q)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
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
        <section className="space-y-3">
          {!sessions || sessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center text-xs text-ink-secondary">
              Belum ada riwayat sesi baca untuk buku ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sessions.map((s) => {
                const pagesDelta = Math.max(0, s.endPage - s.startPage);
                const speed = calculatePagesPerHour(pagesDelta, s.durationSeconds);
                return (
                  <article
                    key={s.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-card p-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-medium text-ink-secondary">
                        {formatDateTimeId(s.startedAt)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-ink">
                        <span className="tabular-nums">
                          Hal. {formatPageDisplay(s.startPage, s.startPageLabel)} →{' '}
                          {formatPageDisplay(s.endPage, s.endPageLabel)}
                        </span>
                        <span className="rounded-md bg-success-soft px-2 py-0.5 text-xs font-semibold text-success tabular-nums">
                          +{pagesDelta} hal
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
                        <span>Durasi: {formatDurationHuman(s.durationSeconds)}</span>
                        <span>
                          Kecepatan:{' '}
                          {speed !== null ? `${speed.toFixed(1)} hal/jam` : '—'}
                        </span>
                        {s.endLine && <span>Baris {s.endLine}</span>}
                      </div>
                      {s.endSnippet && (
                        <p className="truncate text-xs italic text-ink-muted">
                          “{s.endSnippet}”
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label="Hapus sesi"
                      onClick={() => s.id && setDeleteSessionId(s.id)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-muted transition hover:bg-danger-soft hover:text-danger"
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
        title="Hapus Buku?"
        message={`Buku "${book.title}" beserta semua catatan, kutipan, dan riwayat sesinya akan dihapus permanen.`}
        confirmLabel="Hapus Buku"
        destructive
      />

      <ConfirmModal
        open={Boolean(deleteNoteTarget)}
        onClose={() => setDeleteNoteTarget(null)}
        onConfirm={handleDeleteNoteConfirm}
        title={
          deleteNoteTarget?.type === 'quote' ? 'Hapus Kutipan?' : 'Hapus Catatan?'
        }
        message="Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        destructive
      />

      <ConfirmModal
        open={Boolean(deleteSessionId)}
        onClose={() => setDeleteSessionId(null)}
        onConfirm={handleDeleteSessionConfirm}
        title="Hapus Riwayat Sesi?"
        message="Sesi ini akan dihapus dari statistik dan riwayat buku."
        confirmLabel="Hapus"
        destructive
      />
    </div>
  );
}
