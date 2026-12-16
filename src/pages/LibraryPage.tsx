import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookPlus, Search, X, BookOpen, ChevronDown } from 'lucide-react';
import { db, type BookStatus } from '../db/db';
import { BOOK_STATUS_LABELS } from '../utils/format';
import { BookCard } from '../components/BookCard';
import { BookFormModal } from '../components/BookFormModal';

type LibraryFilter = BookStatus | 'all';

const PRIMARY_TABS: BookStatus[] = ['reading', 'finished'];
const DROPDOWN_FILTERS: { value: LibraryFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'tbr', label: BOOK_STATUS_LABELS.tbr },
  { value: 'dnf', label: BOOK_STATUS_LABELS.dnf },
];

export function LibraryPage() {
  const [activeTab, setActiveTab] = useState<LibraryFilter>('reading');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const books = useLiveQuery(
    () => db.books.orderBy('updatedAt').reverse().toArray(),
    [],
  );

  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [dropdownOpen]);

  const counts = useMemo(() => {
    const map: Record<LibraryFilter, number> = {
      all: 0,
      reading: 0,
      tbr: 0,
      finished: 0,
      dnf: 0,
    };
    if (!books) return map;
    map.all = books.length;
    for (const book of books) {
      map[book.status] += 1;
    }
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    if (!books) return undefined;
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (activeTab !== 'all' && book.status !== activeTab) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q)
      );
    });
  }, [books, activeTab, searchQuery]);

  const activeDropdownOption = DROPDOWN_FILTERS.find((opt) => opt.value === activeTab);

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
        className="flex items-center gap-1.5"
      >
        {PRIMARY_TABS.map((status) => {
          const isActive = activeTab === status;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(status);
                setDropdownOpen(false);
              }}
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

        <div ref={dropdownRef} className="relative ml-auto">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
            onClick={() => setDropdownOpen((prev) => !prev)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
              activeDropdownOption
                ? 'bg-accent text-accent-ink shadow-xs'
                : 'border border-line bg-card text-ink-secondary hover:bg-elevated'
            }`}
          >
            <span>{activeDropdownOption ? activeDropdownOption.label : 'Lainnya'}</span>
            {activeDropdownOption && (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] text-accent-ink tabular-nums">
                {counts[activeDropdownOption.value]}
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-20 mt-1.5 w-48 rounded-xl border border-line bg-card p-1 shadow-lg"
            >
              {DROPDOWN_FILTERS.map((opt) => {
                const isSelected = activeTab === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setActiveTab(opt.value);
                      setDropdownOpen(false);
                    }}
                    className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[10px] text-ink-muted tabular-nums">
                      {counts[opt.value]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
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
              : activeTab === 'all'
                ? 'Belum ada buku di perpustakaan'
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
        defaultStatus={activeTab === 'all' ? 'reading' : activeTab}
      />
    </div>
  );
}
