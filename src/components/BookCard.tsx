import { Link } from 'react-router-dom';
import type { Book } from '../db/db';
import {
  BOOK_STATUS_LABELS,
  calculateProgressPercent,
  formatPageDisplay,
} from '../utils/format';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
  showStatus?: boolean;
}

export function BookCard({ book, showStatus = false }: BookCardProps) {
  const percent = calculateProgressPercent(book.currentPage, book.totalPages);
  const hasPosition =
    book.currentPage > 0 ||
    Boolean(book.currentPageLabel) ||
    book.currentLine !== undefined ||
    Boolean(book.lastSnippet);

  return (
    <Link
      to={`/book/${book.id}`}
      className="group flex gap-4 border-b border-line py-5 transition-colors duration-200 ease-out hover:bg-elevated/40"
    >
      <BookCover title={book.title} coverUrl={book.coverUrl} size="md" />

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
        <div>
          <h2 className="truncate font-serif text-[20px] font-medium leading-snug text-ink transition-colors duration-200 ease-out group-hover:text-accent">
            {book.title}
          </h2>
          <p className="truncate text-[15px] text-ink-secondary">
            {book.author}
            {showStatus ? (
              <span className="text-ink-muted"> · {BOOK_STATUS_LABELS[book.status]}</span>
            ) : null}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[13px] tabular-nums">
            <span className="text-ink-secondary">
              {book.currentPage} / {book.totalPages} hal
            </span>
            <span className="font-medium text-ink">{percent}%</span>
          </div>
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {hasPosition && (
          <p className="truncate text-[13px] text-ink-muted tabular-nums">
            Hal. {formatPageDisplay(book.currentPage, book.currentPageLabel)}
            {book.currentLine ? ` · Baris ${book.currentLine}` : ''}
            {book.lastSnippet ? ` · “${book.lastSnippet}”` : ''}
          </p>
        )}
      </div>
    </Link>
  );
}
