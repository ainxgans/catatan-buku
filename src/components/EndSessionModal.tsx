import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { recordReadingSession, type Book } from '../db/db';
import { useToast } from '../context/ToastContext';
import {
  formatDurationHuman,
  formatPageDisplay,
  parsePageInput,
  sanitizePageInput,
  sanitizePositiveIntInput,
} from '../utils/format';
import { Modal } from './Modal';

interface EndSessionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  book: Book;
  elapsedSeconds: number;
  sessionStartedAt: number;
}

export function EndSessionModal({
  open,
  onClose,
  onSaved,
  book,
  elapsedSeconds,
  sessionStartedAt,
}: EndSessionModalProps) {
  const { showToast } = useToast();

  const [endPage, setEndPage] = useState(String(book.currentPage));
  const [endLine, setEndLine] = useState('');
  const [endSnippet, setEndSnippet] = useState('');
  const [markFinished, setMarkFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEndPage(book.currentPageLabel ?? String(book.currentPage));
    setEndLine(book.currentLine !== undefined ? String(book.currentLine) : '');
    setEndSnippet('');
    setMarkFinished(book.currentPage >= book.totalPages);
    setError(null);
  }, [open, book]);

  function handleEndPageChange(value: string) {
    const sanitized = sanitizePageInput(value);
    setEndPage(sanitized);
    const parsed = parsePageInput(sanitized, true);
    if (parsed && !parsed.pageLabel && parsed.pageNumber >= book.totalPages) {
      setMarkFinished(true);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!book.id) return;

    const parsed = parsePageInput(endPage, true);
    if (!parsed) {
      setError('Halaman terakhir harus berupa angka atau Romawi (mis. 42 atau xii).');
      return;
    }

    const parsedLine = endLine.trim()
      ? Number.parseInt(endLine, 10)
      : undefined;

    setSaving(true);
    setError(null);

    try {
      const clampedPage = parsed.pageLabel
        ? 0
        : Math.min(parsed.pageNumber, book.totalPages);
      await recordReadingSession({
        bookId: book.id,
        startPage: book.currentPage,
        startPageLabel: book.currentPageLabel,
        endPage: clampedPage,
        endPageLabel: parsed.pageLabel,
        endLine:
          parsedLine !== undefined && Number.isFinite(parsedLine) && parsedLine > 0
            ? parsedLine
            : undefined,
        endSnippet: endSnippet.trim() || undefined,
        durationSeconds: Math.max(1, elapsedSeconds),
        startedAt: sessionStartedAt,
        endedAt: Date.now(),
        markFinished,
      });
      showToast('Sesi baca tersimpan');
      onSaved();
    } catch {
      setError('Gagal menyimpan sesi baca.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Selesai & simpan sesi">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-lg bg-elevated/60 px-3.5 py-2.5 text-[13px]">
          <p className="text-[15px] font-medium text-ink">{book.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-secondary tabular-nums">
            <span>Durasi {formatDurationHuman(elapsedSeconds)}</span>
            <span>·</span>
            <span>Mulai dari Hal. {formatPageDisplay(book.currentPage, book.currentPageLabel)}</span>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="session-end-page"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Halaman terakhir *
            </label>
            <input
              id="session-end-page"
              type="text"
              required
              autoFocus
              value={endPage}
              onFocus={(e) => {
                if (e.currentTarget.value === '0') e.currentTarget.select();
              }}
              onChange={(e) => handleEndPageChange(e.target.value)}
              placeholder="0 atau iv"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[13px] text-ink-muted tabular-nums">
              dari {book.totalPages} halaman
            </p>
          </div>

          <div>
            <label
              htmlFor="session-end-line"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Baris ke- (opsional)
            </label>
            <input
              id="session-end-line"
              type="text"
              inputMode="numeric"
              value={endLine}
              onChange={(e) => setEndLine(sanitizePositiveIntInput(e.target.value))}
              placeholder="Mis. 12"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="session-end-snippet"
            className="mb-1 block text-[13px] font-medium text-ink-secondary"
          >
            Kata/kalimat terakhir (opsional)
          </label>
          <textarea
            id="session-end-snippet"
            rows={2}
            value={endSnippet}
            onChange={(e) => setEndSnippet(e.target.value)}
            placeholder="Catat beberapa kata terakhir agar mudah lanjut nanti..."
            className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
          <input
            type="checkbox"
            checked={markFinished}
            onChange={(e) => setMarkFinished(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span className="flex items-center gap-1.5 text-[15px] font-medium text-ink">
            <CheckCircle2 className="h-4 w-4 text-success" />
            Tandai buku sebagai Selesai
          </span>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-line bg-card px-4 py-2.5 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
          >
            Lanjut baca
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-lg bg-accent px-5 py-2.5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan sesi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
