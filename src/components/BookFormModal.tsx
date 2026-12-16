import { useEffect, useState, type FormEvent } from 'react';
import { Search, Loader2, WifiOff } from 'lucide-react';
import {
  createBook,
  updateBook,
  type Book,
  type BookStatus,
} from '../db/db';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useToast } from '../context/ToastContext';
import {
  BOOK_STATUS_LABELS,
  parsePageInput,
  sanitizePageInput,
  sanitizePositiveIntInput,
} from '../utils/format';
import {
  getGoogleBooksApiKey,
  searchBooksOnline,
  type BookSearchResult,
} from '../utils/bookSearch';
import { Modal } from './Modal';

interface BookFormModalProps {
  open: boolean;
  onClose: () => void;
  book?: Book | null;
  defaultStatus?: BookStatus;
}

export function BookFormModal({
  open,
  onClose,
  book,
  defaultStatus = 'reading',
}: BookFormModalProps) {
  const isEdit = Boolean(book?.id);
  const isOnline = useOnlineStatus();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState('200');
  const [currentPage, setCurrentPage] = useState('0');
  const [currentLine, setCurrentLine] = useState('');
  const [lastSnippet, setLastSnippet] = useState('');
  const [status, setStatus] = useState<BookStatus>(defaultStatus);
  const [coverUrl, setCoverUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<BookSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const hasGoogleKey = Boolean(getGoogleBooksApiKey());

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setSearchQuery('');
    setSearchResults([]);
    setSearchMessage(null);

    if (book) {
      setTitle(book.title);
      setAuthor(book.author);
      setTotalPages(String(book.totalPages));
      setCurrentPage(book.currentPageLabel ?? String(book.currentPage));
      setCurrentLine(book.currentLine !== undefined ? String(book.currentLine) : '');
      setLastSnippet(book.lastSnippet ?? '');
      setStatus(book.status);
      setCoverUrl(book.coverUrl ?? '');
    } else {
      setTitle('');
      setAuthor('');
      setTotalPages('200');
      setCurrentPage('0');
      setCurrentLine('');
      setLastSnippet('');
      setStatus(defaultStatus);
      setCoverUrl('');
    }
  }, [open, book, defaultStatus]);

  async function handleBookSearch() {
    const q = searchQuery.trim();
    if (!q || !isOnline) return;

    setSearchLoading(true);
    setSearchMessage(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    try {
      const { results, fallbackNotice } = await searchBooksOnline(
        q,
        controller.signal,
      );
      setSearchResults(results);
      if (results.length === 0) {
        setSearchMessage('Tidak ada hasil ditemukan.');
      } else if (fallbackNotice) {
        setSearchMessage(fallbackNotice);
      }
    } catch (err) {
      setSearchMessage(
        err instanceof Error && err.name === 'AbortError'
          ? 'Pencarian timeout. Coba lagi atau isi manual.'
          : 'Gagal mencari buku online. Isi manual saja.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      setSearchLoading(false);
    }
  }

  function applySearchResult(result: BookSearchResult) {
    setTitle(result.title);
    setAuthor(result.author);
    if (result.totalPages && result.totalPages > 0) {
      setTotalPages(String(result.totalPages));
    }
    if (result.coverUrl) {
      setCoverUrl(result.coverUrl);
    }
    setSearchResults([]);
    showToast(
      `Detail buku diisi dari ${result.source === 'google' ? 'Google Books' : 'Open Library'}`,
      'info',
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedAuthor = author.trim();
    const parsedTotal = Number.parseInt(totalPages, 10);
    const parsedCurrent = parsePageInput(currentPage, true);
    const parsedLine = currentLine.trim()
      ? Number.parseInt(currentLine, 10)
      : undefined;

    if (!trimmedTitle) {
      setFormError('Judul buku wajib diisi.');
      return;
    }
    if (!trimmedAuthor) {
      setFormError('Nama penulis wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedTotal) || parsedTotal < 1) {
      setFormError('Total halaman minimal 1.');
      return;
    }
    if (!parsedCurrent) {
      setFormError('Halaman saat ini harus berupa angka atau Romawi (mis. 42 atau xii).');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        title: trimmedTitle,
        author: trimmedAuthor,
        totalPages: parsedTotal,
        currentPage: parsedCurrent.pageLabel
          ? 0
          : Math.min(parsedCurrent.pageNumber, parsedTotal),
        currentPageLabel: parsedCurrent.pageLabel,
        currentLine:
          parsedLine !== undefined && Number.isFinite(parsedLine) && parsedLine > 0
            ? parsedLine
            : undefined,
        lastSnippet: lastSnippet.trim() || undefined,
        status,
        coverUrl: coverUrl.trim() || undefined,
      };

      if (isEdit && book?.id) {
        await updateBook(book.id, payload);
        showToast('Perubahan buku disimpan');
      } else {
        await createBook(payload);
        showToast('Buku ditambahkan ke perpustakaan');
      }
      onClose();
    } catch {
      setFormError('Gagal menyimpan buku. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Buku' : 'Tambah Buku'}
    >
      <div className="space-y-4">
        {!isEdit && (
          <div className="border-b border-line pb-4">
            {isOnline ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="book-online-search"
                    className="block text-[13px] font-medium text-ink-secondary"
                  >
                    Cari buku online (opsional)
                  </label>
                  <span className="text-[13px] text-ink-muted">
                    {hasGoogleKey ? 'Google Books & Open Library' : 'Open Library'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    id="book-online-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleBookSearch();
                      }
                    }}
                    placeholder="Judul atau penulis..."
                    className="min-h-11 flex-1 rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleBookSearch()}
                    disabled={searchLoading || !searchQuery.trim()}
                    aria-label="Cari buku online"
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-elevated px-3.5 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-muted disabled:opacity-50"
                  >
                    {searchLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {!hasGoogleKey && (
                  <p className="text-[13px] text-ink-muted">
                    Ingin hasil buku Indonesia lebih lengkap? Tambahkan Google Books API
                    Key di Pengaturan.
                  </p>
                )}

                {searchMessage && (
                  <p className="text-[13px] text-ink-secondary">{searchMessage}</p>
                )}

                {searchResults.length > 0 && (
                  <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg">
                    {searchResults.map((result) => (
                      <li key={result.id}>
                        <button
                          type="button"
                          onClick={() => applySearchResult(result)}
                          className="flex w-full items-center gap-3 p-2.5 text-left transition-colors duration-150 ease-out hover:bg-elevated"
                        >
                          {result.coverUrl ? (
                            <img
                              src={result.coverUrl}
                              alt=""
                              className="h-11 w-8 shrink-0 rounded-[3px] border border-line object-cover"
                            />
                          ) : (
                            <div className="h-11 w-8 shrink-0 rounded-[3px] bg-muted" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-medium text-ink">
                              {result.title}
                            </p>
                            <p className="truncate text-[13px] text-ink-secondary">
                              {result.author}
                              {result.totalPages ? ` · ${result.totalPages} hal` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 text-[13px] text-ink-muted">
                            {result.source === 'google' ? 'Google' : 'Open Library'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[13px] text-ink-secondary">
                <WifiOff className="h-4 w-4 shrink-0 text-warning" />
                <span>Pencarian online nonaktif saat offline. Isi detail secara manual.</span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {formError && (
            <div className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="book-title" className="mb-1 block text-[13px] font-medium text-ink-secondary">
              Judul buku *
            </label>
            <input
              id="book-title"
              type="text"
              required
              autoFocus={!isEdit}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Atomic Habits"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="book-author" className="mb-1 block text-[13px] font-medium text-ink-secondary">
              Penulis *
            </label>
            <input
              id="book-author"
              type="text"
              required
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Contoh: James Clear"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="book-total" className="mb-1 block text-[13px] font-medium text-ink-secondary">
                Total halaman *
              </label>
              <input
                id="book-total"
                type="text"
                inputMode="numeric"
                required
                value={totalPages}
                onChange={(e) => setTotalPages(sanitizePositiveIntInput(e.target.value))}
                className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="book-current" className="mb-1 block text-[13px] font-medium text-ink-secondary">
                Halaman saat ini
              </label>
              <input
                id="book-current"
                type="text"
                value={currentPage}
                onFocus={(e) => {
                  if (e.currentTarget.value === '0') e.currentTarget.select();
                }}
                onChange={(e) => setCurrentPage(sanitizePageInput(e.target.value))}
                placeholder="0 atau iv"
                className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="book-status" className="mb-1 block text-[13px] font-medium text-ink-secondary">
                Status
              </label>
              <select
                id="book-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BookStatus)}
                className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink focus:border-accent focus:outline-none"
              >
                {(Object.keys(BOOK_STATUS_LABELS) as BookStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {BOOK_STATUS_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="book-line" className="mb-1 block text-[13px] font-medium text-ink-secondary">
                Baris terakhir (opsional)
              </label>
              <input
                id="book-line"
                type="text"
                inputMode="numeric"
                value={currentLine}
                onChange={(e) => setCurrentLine(sanitizePositiveIntInput(e.target.value))}
                placeholder="Mis. 12"
                className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="book-snippet" className="mb-1 block text-[13px] font-medium text-ink-secondary">
              Kata/kalimat terakhir (opsional)
            </label>
            <input
              id="book-snippet"
              type="text"
              value={lastSnippet}
              onChange={(e) => setLastSnippet(e.target.value)}
              placeholder="Potongan kalimat terakhir dibaca..."
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="book-cover" className="mb-1 block text-[13px] font-medium text-ink-secondary">
              URL sampul (opsional)
            </label>
            <input
              id="book-cover"
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://..."
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-line bg-card px-4 py-2.5 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-accent px-5 py-2.5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan' : 'Tambah buku'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
