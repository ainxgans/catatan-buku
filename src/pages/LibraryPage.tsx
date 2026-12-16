import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookPlus, Search, X, ChevronDown } from 'lucide-react';
import { db, type BookStatus } from '../db/db';
import { BOOK_STATUS_LABELS } from '../utils/format';
import { BookCard } from '../components/BookCard';
import { BookFormModal } from '../components/BookFormModal';

type LibraryFilter = BookStatus | 'all';

const PRIMARY_TABS: BookStatus[] = ['reading', 'finished'];
const SECONDARY_TABS: { value: LibraryFilter; label: string }[] = [
  { value: 'tbr', label: BOOK_STATUS_LABELS.tbr },
  { value: 'dnf', label: BOOK_STATUS_LABELS.dnf },
  { value: 'all', label: 'Semua' },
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

  const activeDropdownOption = SECONDARY_TABS.find((opt) => opt.value === activeTab);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-serif text-[1.75rem] font-medium leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2rem]">
          Perpustakaan
        </h1>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setSearchQuery('');
            }}
            aria-label="Cari buku di perpustakaan"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover sm:px-4"
          >
            <BookPlus className="h-4 w-4 shrink-0" />
            <span>Tambah buku</span>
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
            className="min-h-11 w-full rounded-lg border border-line bg-card pl-9 pr-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Filter status buku"
        className="flex items-center gap-5 border-b border-line"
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
              className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 text-[15px] font-medium transition-colors duration-200 ease-out ${
                isActive
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              <span>{BOOK_STATUS_LABELS[status]}</span>
              <span className="text-[13px] text-ink-muted tabular-nums">
                {counts[status]}
              </span>
            </button>
          );
        })}

        {SECONDARY_TABS.map((opt) => {
          const isActive = activeTab === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(opt.value);
                setDropdownOpen(false);
              }}
              className={`-mb-px hidden min-h-11 shrink-0 items-center gap-1.5 border-b-2 text-[15px] font-medium transition-colors duration-200 ease-out md:inline-flex ${
                isActive
                  ? 'border-accent text-ink'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              <span>{opt.label}</span>
              <span className="text-[13px] text-ink-muted tabular-nums">
                {counts[opt.value]}
              </span>
            </button>
          );
        })}

        <div ref={dropdownRef} className="relative ml-auto md:hidden">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
            onClick={() => setDropdownOpen((prev) => !prev)}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 text-[15px] font-medium transition-colors duration-200 ease-out ${
              activeDropdownOption
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            <span>{activeDropdownOption ? activeDropdownOption.label : 'Lainnya'}</span>
            {activeDropdownOption && (
              <span className="text-[13px] text-ink-muted tabular-nums">
                {counts[activeDropdownOption.value]}
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-ink-muted transition-transform duration-200 ease-out ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-20 mt-1.5 w-48 rounded-lg border border-line bg-card p-1 shadow-lg"
            >
              {SECONDARY_TABS.map((opt) => {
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
                    className={`flex min-h-10 w-full items-center justify-between rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                      isSelected
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[13px] text-ink-muted tabular-nums">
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
        <div className="divide-y divide-line">
          <div className="h-28 animate-pulse py-5" />
          <div className="h-28 animate-pulse py-5" />
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-[15px] font-medium text-ink">
            {searchQuery.trim()
              ? 'Tidak ada buku yang cocok'
              : activeTab === 'all'
                ? 'Belum ada buku di perpustakaan'
                : `Belum ada buku "${BOOK_STATUS_LABELS[activeTab]}"`}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-[15px] text-ink-secondary">
            {searchQuery.trim()
              ? 'Coba kata kunci lain atau hapus filter pencarian.'
              : 'Tambahkan buku baru untuk mulai melacak progres bacaanmu.'}
          </p>
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              <BookPlus className="h-4 w-4" />
              <span>Tambah buku</span>
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-line">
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
