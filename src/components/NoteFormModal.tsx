import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  createBookNote,
  updateBookNote,
  type BookNote,
  type NoteType,
} from '../db/db';
import { useToast } from '../context/ToastContext';
import { Modal } from './Modal';

interface NoteFormModalProps {
  open: boolean;
  onClose: () => void;
  bookId: number;
  type: NoteType;
  note?: BookNote | null;
  existingChapters: string[];
  defaultPage?: number;
}

export function NoteFormModal({
  open,
  onClose,
  bookId,
  type,
  note,
  existingChapters,
  defaultPage,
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
      setPageNumber(note.pageNumber !== undefined ? String(note.pageNumber) : '');
      setContent(note.content);
    } else {
      setChapter(existingChapters[0] ?? 'Umum');
      setPageNumber(defaultPage && defaultPage > 0 ? String(defaultPage) : '');
      setContent('');
    }
  }, [open, note, existingChapters, defaultPage]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      setError(type === 'quote' ? 'Isi kutipan wajib diisi.' : 'Isi catatan wajib diisi.');
      return;
    }

    const parsedPage = pageNumber.trim()
      ? Number.parseInt(pageNumber, 10)
      : undefined;

    setSaving(true);
    setError(null);

    try {
      const payload = {
        chapter: chapter.trim() || 'Umum',
        pageNumber:
          parsedPage !== undefined && Number.isFinite(parsedPage) && parsedPage > 0
            ? parsedPage
            : undefined,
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
      ? 'Edit Kutipan'
      : 'Edit Catatan'
    : type === 'quote'
      ? 'Tambah Kutipan'
      : 'Tambah Catatan';

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        {error && (
          <div className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label
              htmlFor="note-chapter"
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Bab / Bagian
            </label>
            <input
              id="note-chapter"
              type="text"
              list={chapterListId}
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="Mis. Bab 1, Umum"
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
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
              className="mb-1 block text-xs font-medium text-ink-secondary"
            >
              Halaman
            </label>
            <input
              id="note-page"
              type="number"
              min={1}
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
              placeholder="Hal."
              className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="note-content"
            className="mb-1 block text-xs font-medium text-ink-secondary"
          >
            {type === 'quote' ? 'Teks Kutipan *' : 'Isi Catatan *'}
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
            className="w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-line bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-muted"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
