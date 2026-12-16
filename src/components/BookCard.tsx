import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import type { Book } from '../db/db';
import { calculateProgressPercent, formatPageDisplay } from '../utils/format';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
}

export function BookCard({ book }: BookCardProps) {
  const percent = calculateProgressPercent(book.currentPage, book.totalPages);
  const hasPosition =
    book.currentPage > 0 ||
    Boolean(book.currentPageLabel) ||
    book.currentLine !== undefined ||
    Boolean(book.lastSnippet);

  return (
    <Link
      to={`/book/${book.id}`}
      className="flex gap-3.5 rounded-2xl border border-line bg-card p-3.5 shadow-2xs transition hover:border-accent/40 active:scale-[0.99]"
    >
      <BookCover title={book.title} coverUrl={book.coverUrl} size="md" />

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div>
          <h2 className="truncate text-[15px] font-semibold leading-snug text-ink">
            {book.title}
          </h2>
          <p className="truncate text-xs text-ink-secondary">{book.author}</p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-secondary tabular-nums">
              {book.currentPage} / {book.totalPages} hal
            </span>
            <span className="font-semibold text-accent tabular-nums">{percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {hasPosition && (
          <div className="flex items-center gap-1.5 rounded-lg bg-elevated px-2.5 py-1.5 text-[11px] text-ink-secondary">
            <Bookmark className="h-3 w-3 shrink-0 text-accent" />
            <span className="shrink-0 font-medium text-ink">
              Hal. {formatPageDisplay(book.currentPage, book.currentPageLabel)}
              {book.currentLine ? ` • Baris ${book.currentLine}` : ''}
            </span>
            {book.lastSnippet && (
              <span className="truncate italic text-ink-muted">
                “{book.lastSnippet}”
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
