import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  createBookNote,
  updateBookNote,
  type BookNote,
  type NoteType,
} from '../db/db';
import { useToast } from '../context/ToastContext';
import { parsePageInput, sanitizePageInput } from '../utils/format';
import { Modal } from './Modal';

interface NoteFormModalProps {
  open: boolean;
  onClose: () => void;
  bookId: number;
  type: NoteType;
  note?: BookNote | null;
  existingChapters: string[];
  defaultPage?: number;
  defaultPageLabel?: string;
}

export function NoteFormModal({
  open,
  onClose,
  bookId,
  type,
  note,
  existingChapters,
  defaultPage,
  defaultPageLabel,
}: NoteFormModalProps) {
  const isEdit = Boolean(note?.id);
  const { showToast } = useToast();
  const chapterListId = useId();

  const [chapter, setChapter] = useState('Umum');
  const [pageNumber, setPageNumber] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (note) {
      setChapter(note.chapter || 'Umum');
      setPageNumber(
        note.pageLabel ??
          (note.pageNumber !== undefined ? String(note.pageNumber) : ''),
      );
      setContent(note.content);
    } else {
      setChapter(existingChapters[0] ?? 'Umum');
      setPageNumber(
        defaultPageLabel ?? (defaultPage && defaultPage > 0 ? String(defaultPage) : ''),
      );
      setContent('');
    }
  }, [open, note, existingChapters, defaultPage, defaultPageLabel]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      setError(type === 'quote' ? 'Isi kutipan wajib diisi.' : 'Isi catatan wajib diisi.');
      return;
    }

    const trimmedPage = pageNumber.trim();
    let parsedPageNumber: number | undefined;
    let parsedPageLabel: string | undefined;

    if (trimmedPage) {
      const parsed = parsePageInput(trimmedPage, false);
      if (!parsed) {
        setError('Halaman harus berupa angka (>= 1) atau Romawi (mis. xii).');
        return;
      }
      if (parsed.pageLabel) {
        parsedPageLabel = parsed.pageLabel;
      } else {
        parsedPageNumber = parsed.pageNumber;
      }
    }

    setSaving(true);
    setError(null);

    try {
      const payload = {
        chapter: chapter.trim() || 'Umum',
        pageNumber: parsedPageNumber,
        pageLabel: parsedPageLabel,
        content: trimmedContent,
      };

      if (isEdit && note?.id) {
        await updateBookNote(note.id, payload);
        showToast(type === 'quote' ? 'Kutipan diperbarui' : 'Catatan diperbarui');
      } else {
        await createBookNote({
          bookId,
          type,
          ...payload,
        });
        showToast(type === 'quote' ? 'Kutipan disimpan' : 'Catatan disimpan');
      }
      onClose();
    } catch {
      setError('Gagal menyimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const title = isEdit
    ? type === 'quote'
      ? 'Edit kutipan'
      : 'Edit catatan'
    : type === 'quote'
      ? 'Tambah kutipan'
      : 'Tambah catatan';

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        {error && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label
              htmlFor="note-chapter"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Bab / bagian
            </label>
            <input
              id="note-chapter"
              type="text"
              list={chapterListId}
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="Mis. Bab 1, Umum"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            <datalist id={chapterListId}>
              {existingChapters.map((ch) => (
                <option key={ch} value={ch} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="note-page"
              className="mb-1 block text-[13px] font-medium text-ink-secondary"
            >
              Halaman
            </label>
            <input
              id="note-page"
              type="text"
              value={pageNumber}
              onChange={(e) => setPageNumber(sanitizePageInput(e.target.value))}
              placeholder="Hal. / iv"
              className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="note-content"
            className="mb-1 block text-[13px] font-medium text-ink-secondary"
          >
            {type === 'quote' ? 'Teks kutipan *' : 'Isi catatan *'}
          </label>
          <textarea
            id="note-content"
            rows={4}
            required
            autoFocus
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              type === 'quote'
                ? 'Tulis kalimat berkesan dari buku ini...'
                : 'Tulis ringkasan atau pemikiranmu...'
            }
            className={`w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none ${
              type === 'quote' ? 'font-serif italic' : ''
            }`}
          />
        </div>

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
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
