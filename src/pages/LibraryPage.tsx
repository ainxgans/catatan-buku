import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookPlus, Search, X, BookOpen } from 'lucide-react';
import { db, type BookStatus } from '../db/db';
import { BOOK_STATUS_LABELS } from '../utils/format';
import { BookCard } from '../components/BookCard';
import { BookFormModal } from '../components/BookFormModal';

const STATUS_TABS: BookStatus[] = ['reading', 'tbr', 'finished', 'dnf'];

export function LibraryPage() {
  const [activeTab, setActiveTab] = useState<BookStatus>('reading');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const books = useLiveQuery(
    () => db.books.orderBy('updatedAt').reverse().toArray(),
    [],
  );

  const counts = useMemo(() => {
    const map: Record<BookStatus, number> = {
      reading: 0,
      tbr: 0,
      finished: 0,
      dnf: 0,
    };
    if (!books) return map;
    for (const book of books) {
      map[book.status] += 1;
    }
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    if (!books) return undefined;
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (book.status !== activeTab) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q)
      );
    });
  }, [books, activeTab, searchQuery]);

  return (
    <div className="space-y-4 px-4 pt-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Catatan Buku</h1>
          <p className="text-xs text-ink-secondary">
            {books ? `${books.length} buku di perpustakaan` : 'Memuat perpustakaan...'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setSearchQuery('');
            }}
            aria-label="Cari buku di perpustakaan"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-ink-secondary transition hover:bg-elevated hover:text-ink"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-semibold text-accent-ink shadow-xs transition hover:bg-accent-hover"
          >
            <BookPlus className="h-4 w-4" />
            <span>Tambah</span>
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter judul atau penulis..."
            className="min-h-11 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter status buku"
        className="flex gap-1.5 overflow-x-auto pb-1"
      >
        {STATUS_TABS.map((status) => {
          const isActive = activeTab === status;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(status)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
                isActive
                  ? 'bg-accent text-accent-ink shadow-xs'
                  : 'border border-line bg-card text-ink-secondary hover:bg-elevated'
              }`}
            >
              <span>{BOOK_STATUS_LABELS[status]}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  isActive ? 'bg-white/20 text-accent-ink' : 'bg-elevated text-ink-muted'
                }`}
              >
                {counts[status]}
              </span>
            </button>
          );
        })}
      </div>

      {filteredBooks === undefined ? (
        <div className="space-y-3 py-4">
          <div className="h-28 animate-pulse rounded-2xl bg-elevated" />
          <div className="h-28 animate-pulse rounded-2xl bg-elevated" />
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-card/60 px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-ink">
            {searchQuery.trim()
              ? 'Tidak ada buku yang cocok'
              : `Belum ada buku "${BOOK_STATUS_LABELS[activeTab]}"`}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {searchQuery.trim()
              ? 'Coba kata kunci lain atau hapus filter pencarian.'
              : 'Tambahkan buku baru untuk mulai melacak progres bacaanmu.'}
          </p>
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              <BookPlus className="h-4 w-4" />
              <span>Tambah Buku</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBooks.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}

      <BookFormModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        defaultStatus={activeTab}
      />
    </div>
  );
}
