import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { recordReadingSession, type Book } from '../db/db';
import { useToast } from '../context/ToastContext';
import { formatDurationHuman } from '../utils/format';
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
    setEndPage(String(book.currentPage));
    setEndLine(book.currentLine !== undefined ? String(book.currentLine) : '');
    setEndSnippet('');
    setMarkFinished(book.currentPage >= book.totalPages);
    setError(null);
  }, [open, book]);

  const parsedEndPage = Number.parseInt(endPage || '0', 10);

  function handleEndPageChange(value: string) {
    setEndPage(value);
    const num = Number.parseInt(value || '0', 10);
    if (Number.isFinite(num) && num >= book.totalPages) {
      setMarkFinished(true);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!book.id) return;

    if (!Number.isFinite(parsedEndPage) || parsedEndPage < 0) {
      setError('Halaman terakhir tidak valid.');
      return;
    }

    const parsedLine = endLine.trim()
      ? Number.parseInt(endLine, 10)
      : undefined;

    setSaving(true);
    setError(null);

    try {
      const clampedPage = Math.min(parsedEndPage, book.totalPages);
      await recordReadingSession({
        bookId: book.id,
        startPage: book.currentPage,
        endPage: clampedPage,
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
    <Modal open={open} onClose={onClose} title="Selesai & Simpan Sesi">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-xl border border-line bg-elevated p-3 text-xs">
          <p className="font-semibold text-ink">{book.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-secondary">
            <span>Durasi: {formatDurationHuman(elapsedSeconds)}</span>
            <span>•</span>
            <span>Mulai dari Hal. {book.currentPage}</span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="session-end-page"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Halaman Terakhir *
            </label>
            <input
              id="session-end-page"
              type="number"
              min={0}
              max={book.totalPages}
              required
              autoFocus
              value={endPage}
              onChange={(e) => handleEndPageChange(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-ink tabular-nums focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              dari {book.totalPages} halaman
            </p>
          </div>

          <div>
            <label
              htmlFor="session-end-line"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Baris ke- (Opsional)
            </label>
            <input
              id="session-end-line"
              type="number"
              min={1}
              value={endLine}
              onChange={(e) => setEndLine(e.target.value)}
              placeholder="Mis. 12"
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="session-end-snippet"
            className="mb-1 block text-xs font-medium text-ink-secondary"
          >
            Kata/Kalimat Terakhir (Opsional)
          </label>
          <textarea
            id="session-end-snippet"
            rows={2}
            value={endSnippet}
            onChange={(e) => setEndSnippet(e.target.value)}
            placeholder="Catat beberapa kata terakhir agar mudah lanjut nanti..."
            className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-elevated px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={markFinished}
            onChange={(e) => setMarkFinished(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <CheckCircle2 className="h-4 w-4 text-success" />
            Tandai buku sebagai Selesai
          </span>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-line bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-muted"
          >
            Lanjut Baca
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Sesi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
