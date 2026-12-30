import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { recordReadingSession, type Book } from '../db/db';
import { useToast } from '../context/ToastContext';
import {
  parsePageInput,
  sanitizePageInput,
  sanitizePositiveIntInput,
  toLocalDateKey,
} from '../utils/format';
import { Modal } from './Modal';

interface ManualSessionModalProps {
  open: boolean;
  onClose: () => void;
  book: Book;
}

export function ManualSessionModal({
  open,
  onClose,
  book,
}: ManualSessionModalProps) {
  const { showToast } = useToast();
  const todayKey = toLocalDateKey(Date.now());

  const [dateKey, setDateKey] = useState(todayKey);
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [startPage, setStartPage] = useState(String(book.currentPage));
  const [endPage, setEndPage] = useState(String(book.currentPage));
  const [endLine, setEndLine] = useState('');
  const [endSnippet, setEndSnippet] = useState('');
  const [markFinished, setMarkFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const currentDisplay = book.currentPageLabel ?? String(book.currentPage);
    setDateKey(toLocalDateKey(Date.now()));
    setDurationMinutes('30');
    setStartPage(currentDisplay);
    setEndPage(currentDisplay);
    setEndLine('');
    setEndSnippet('');
    setMarkFinished(false);
    setError(null);
  }, [open, book]);

  const willSkipBookProgress = useMemo(() => {
    if (dateKey >= todayKey) return false;
    const parsedEnd = parsePageInput(endPage, true);
    if (!parsedEnd) return false;
    if (parsedEnd.pageLabel) return true;
    const clampedEnd = Math.min(parsedEnd.pageNumber, book.totalPages);
    return clampedEnd < book.currentPage;
  }, [dateKey, todayKey, endPage, book.totalPages, book.currentPage]);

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

    const currentTodayKey = toLocalDateKey(Date.now());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      setError('Tanggal baca tidak valid.');
      return;
    }
    if (dateKey > currentTodayKey) {
      setError('Tanggal baca tidak boleh melebihi hari ini.');
      return;
    }

    const parsedMinutes = Number.parseInt(durationMinutes, 10);
    if (!Number.isFinite(parsedMinutes) || parsedMinutes < 1) {
      setError('Durasi minimal 1 menit.');
      return;
    }

    const parsedStart = parsePageInput(startPage, true);
    const parsedEnd = parsePageInput(endPage, true);
    if (!parsedStart || !parsedEnd) {
      setError('Halaman harus berupa angka atau Romawi (mis. 42 atau xii).');
      return;
    }

    const durationSeconds = parsedMinutes * 60;
    const clampedStart = parsedStart.pageLabel
      ? 0
      : Math.min(parsedStart.pageNumber, book.totalPages);
    const clampedEnd = parsedEnd.pageLabel
      ? 0
      : Math.min(parsedEnd.pageNumber, book.totalPages);

    const parsedLine = endLine.trim()
      ? Number.parseInt(endLine, 10)
      : undefined;

    let startedAt: number;
    let endedAt: number;
    if (dateKey === currentTodayKey) {
      const now = new Date();
      const todayMidnightMs = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      ).getTime();
      endedAt = now.getTime();
      startedAt = Math.max(todayMidnightMs, endedAt - durationSeconds * 1000);
    } else {
      const [y, m, d] = dateKey.split('-').map(Number);
      startedAt = new Date(y, m - 1, d, 12, 0, 0).getTime();
      endedAt = startedAt + durationSeconds * 1000;
    }

    const isBackdate = dateKey < currentTodayKey;
    const shouldUpdateProgress =
      !isBackdate || (!parsedEnd.pageLabel && clampedEnd >= book.currentPage);

    setSaving(true);
    setError(null);
    try {
      await recordReadingSession({
        bookId: book.id,
        startPage: clampedStart,
        startPageLabel: parsedStart.pageLabel,
        endPage: clampedEnd,
        endPageLabel: parsedEnd.pageLabel,
        endLine:
          parsedLine !== undefined && Number.isFinite(parsedLine) && parsedLine > 0
            ? parsedLine
            : undefined,
        endSnippet: endSnippet.trim() || undefined,
        durationSeconds,
        startedAt,
        endedAt,
        markFinished,
        updateBookProgress: shouldUpdateProgress,
      });
      showToast('Sesi manual tersimpan');
      onClose();
    } catch {
      setError('Gagal menyimpan sesi manual.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Catat sesi manual">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-lg bg-elevated/60 px-3.5 py-2.5">
          <p className="text-[15px] font-medium text-ink">{book.title}</p>
          <p className="mt-0.5 text-[13px] text-ink-secondary tabular-nums">
            Progres saat ini: {book.currentPage} / {book.totalPages} halaman
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="manual-session-date"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Tanggal baca *
            </label>
            <input
              id="manual-session-date"
              type="date"
              required
              max={todayKey}
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="manual-session-duration"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Durasi (menit) *
            </label>
            <input
              id="manual-session-duration"
              type="text"
              inputMode="numeric"
              required
              value={durationMinutes}
              onChange={(e) =>
                setDurationMinutes(sanitizePositiveIntInput(e.target.value))
              }
              placeholder="30"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="manual-start-page"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Halaman awal *
            </label>
            <input
              id="manual-start-page"
              type="text"
              required
              value={startPage}
              onFocus={(e) => {
                if (e.currentTarget.value === '0') e.currentTarget.select();
              }}
              onChange={(e) => setStartPage(sanitizePageInput(e.target.value))}
              placeholder="0 atau iv"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="manual-end-page"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Halaman akhir *
            </label>
            <input
              id="manual-end-page"
              type="text"
              required
              value={endPage}
              onFocus={(e) => {
                if (e.currentTarget.value === '0') e.currentTarget.select();
              }}
              onChange={(e) => handleEndPageChange(e.target.value)}
              placeholder="0 atau xii"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {willSkipBookProgress && (
          <p className="rounded-lg border border-line bg-elevated/50 px-3 py-2 text-[13px] text-ink-secondary">
            Sesi ini dicatat ke riwayat &amp; statistik tanggal tersebut tanpa
            memundurkan posisi baca buku saat ini (hal. {book.currentPage}).
          </p>
        )}

        <div>
          <label
            htmlFor="manual-end-line"
            className="mb-1 block text-[13px] font-medium text-ink-secondary"
          >
            Baris ke- (opsional)
          </label>
          <input
            id="manual-end-line"
            type="text"
            inputMode="numeric"
            value={endLine}
            onChange={(e) => setEndLine(sanitizePositiveIntInput(e.target.value))}
            placeholder="Mis. 12"
            className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="manual-end-snippet"
            className="mb-1 block text-[13px] font-medium text-ink-secondary"
          >
            Kata/kalimat terakhir (opsional)
          </label>
          <textarea
            id="manual-end-snippet"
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
            Batal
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
