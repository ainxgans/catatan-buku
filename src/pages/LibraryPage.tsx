import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookPlus, Search, X, ChevronDown, Play, CheckCircle2 } from 'lucide-react';
import { db, type BookStatus } from '../db/db';
import {
  BOOK_STATUS_LABELS,
  calculateProgressPercent,
  formatPageDisplay,
} from '../utils/format';
import { computeDailyGoalProgress } from '../utils/stats';
import { BookCard } from '../components/BookCard';
import { BookCover } from '../components/BookCover';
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
  const goals = useLiveQuery(() => db.goals.get('default'), []);
  const todayMidnight = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }, []);
  const todaySessions = useLiveQuery(
    () => db.sessions.where('startedAt').aboveOrEqual(todayMidnight).toArray(),
    [todayMidnight],
  );
  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(todaySessions ?? [], goals),
    [todaySessions, goals],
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

  const showSpotlight =
    activeTab === 'reading' &&
    !searchQuery.trim() &&
    filteredBooks !== undefined &&
    filteredBooks.length > 0;

  const spotlightBook = showSpotlight ? filteredBooks[0] : null;
  const listBooks = showSpotlight ? filteredBooks.slice(1) : (filteredBooks ?? []);

  const spotlightPercent = spotlightBook
    ? calculateProgressPercent(spotlightBook.currentPage, spotlightBook.totalPages)
    : 0;

  const spotlightHasPosition = Boolean(
    spotlightBook &&
      (spotlightBook.currentPage > 0 ||
        spotlightBook.currentPageLabel ||
        spotlightBook.currentLine !== undefined ||
        spotlightBook.lastSnippet),
  );

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-[clamp(2rem,4vw,2.625rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
            Perpustakaan
          </h1>
          {books && books.length > 0 && (
            <p className="mt-1 whitespace-nowrap text-[13px] text-ink-muted tabular-nums">
              {counts.reading} dibaca · {counts.finished} selesai
            </p>
          )}
        </div>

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

      {dailyGoal.active && (
        <Link
          to="/stats"
          className="block rounded-lg border border-line bg-card px-3.5 py-2.5 transition-colors duration-200 ease-out hover:bg-elevated/50"
        >
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="text-ink-secondary tabular-nums">
              Target hari ini ·{' '}
              <span className="font-medium text-ink">
                {dailyGoal.current} / {dailyGoal.target}{' '}
                {dailyGoal.unit === 'minutes' ? 'mnt' : 'hal'}
              </span>
            </span>
            {dailyGoal.achieved ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-medium text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Tercapai
              </span>
            ) : (
              <span className="shrink-0 font-medium text-ink-muted tabular-nums">
                {dailyGoal.percent}%
              </span>
            )}
          </div>
          <div className="mt-2 h-[2px] w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                dailyGoal.achieved ? 'bg-success-solid' : 'bg-accent'
              }`}
              style={{ width: `${dailyGoal.percent}%` }}
            />
          </div>
        </Link>
      )}

      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter judul atau penulis..."
            className="min-h-11 w-full rounded-lg border border-line bg-card pl-10 pr-10 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus kata kunci"
              className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 ease-out hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-line">
        <div
          role="tablist"
          aria-label="Filter status buku"
          className="flex items-center gap-5 sm:gap-6"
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
        </div>

        <div ref={dropdownRef} className="relative md:hidden">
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
              className="absolute right-0 top-full z-20 mt-1.5 w-52 rounded-lg border border-line bg-card p-1 shadow-lg"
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
                    className={`flex min-h-11 w-full items-center justify-between rounded-md px-3 text-[15px] font-medium transition-colors duration-150 ease-out ${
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
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-xl bg-elevated" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-28 animate-pulse rounded-lg bg-elevated" />
            <div className="h-28 animate-pulse rounded-lg bg-elevated" />
          </div>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="py-16 text-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="mx-auto mb-3 h-10 w-10 text-ink-muted/60"
          >
            <path
              d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11a1 1 0 0 1 1 1v16a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 1 3 15.5v-10Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M21 5.5A2.5 2.5 0 0 0 18.5 3H13a1 1 0 0 0-1 1v16a2 2 0 0 1 2-2h4.5A2.5 2.5 0 0 0 21 15.5v-10Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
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
        <div className="space-y-6">
          {spotlightBook && (
            <section
              aria-label="Bacaan utama saat ini"
              className="rounded-xl border border-line bg-card p-5 sm:p-6"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
                <Link
                  to={`/book/${spotlightBook.id}`}
                  className="shrink-0 self-start transition-opacity duration-200 ease-out hover:opacity-90"
                >
                  <BookCover
                    title={spotlightBook.title}
                    coverUrl={spotlightBook.coverUrl}
                    size="lg"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <Link
                      to={`/book/${spotlightBook.id}`}
                      className="block font-serif text-[20px] font-medium leading-snug text-ink transition-colors duration-200 ease-out hover:text-accent"
                    >
                      {spotlightBook.title}
                    </Link>
                    <p className="text-[15px] text-ink-secondary">
                      {spotlightBook.author}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] tabular-nums">
                      <span className="text-ink-secondary">
                        {spotlightBook.currentPage} / {spotlightBook.totalPages} halaman
                      </span>
                      <span className="font-medium text-ink">{spotlightPercent}%</span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                        style={{ width: `${spotlightPercent}%` }}
                      />
                    </div>
                  </div>

                  {spotlightHasPosition && (
                    <div className="border-l-2 border-accent/60 pl-3 text-[13px] text-ink-secondary">
                      <p className="tabular-nums">
                        Hal.{' '}
                        {formatPageDisplay(
                          spotlightBook.currentPage,
                          spotlightBook.currentPageLabel,
                        )}
                        {spotlightBook.currentLine
                          ? ` · Baris ${spotlightBook.currentLine}`
                          : ''}
                      </p>
                      {spotlightBook.lastSnippet && (
                        <p className="mt-0.5 truncate italic text-ink-muted">
                          “{spotlightBook.lastSnippet}”
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <Link
                      to={`/timer?bookId=${spotlightBook.id}`}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover sm:w-auto"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Lanjutkan baca</span>
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          )}

          {listBooks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-8">
              {listBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  showStatus={activeTab === 'all'}
                />
              ))}
            </div>
          )}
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
