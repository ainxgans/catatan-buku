import type { Book, BookNote } from '../db/db';
import { toLocalDateKey } from './format';

export function generateNotesMarkdown(
  books: Book[],
  notes: BookNote[],
  selectedBookId: number | 'all' = 'all',
): string {
  const targetBooks =
    selectedBookId === 'all'
      ? books
      : books.filter((b) => b.id === selectedBookId);

  const lines: string[] = [
    `# Catatan & Kutipan Buku`,
    ``,
    `Diekspor pada: ${toLocalDateKey(Date.now())}`,
    ``,
  ];

  for (const book of targetBooks) {
    const bookNotes = notes.filter((n) => n.bookId === book.id);
    if (bookNotes.length === 0 && selectedBookId === 'all') continue;

    lines.push(`## ${book.title} — ${book.author}`);
    lines.push(`Progres: ${book.currentPage} / ${book.totalPages} halaman`);
    lines.push(``);

    const chapterNotes = bookNotes.filter((n) => n.type === 'note');
    const quotes = bookNotes.filter((n) => n.type === 'quote');

    if (chapterNotes.length > 0) {
      const byChapter = new Map<string, BookNote[]>();
      for (const n of chapterNotes) {
        const ch = n.chapter || 'Umum';
        const arr = byChapter.get(ch) ?? [];
        arr.push(n);
        byChapter.set(ch, arr);
      }

      for (const [chapter, list] of byChapter.entries()) {
        lines.push(`### ${chapter}`);
        for (const item of list) {
          const pageVal = item.pageLabel ?? item.pageNumber;
          const pagePrefix = pageVal ? `[Hal. ${pageVal}] ` : '';
          lines.push(`- ${pagePrefix}${item.content}`);
        }
        lines.push(``);
      }
    }

    if (quotes.length > 0) {
      lines.push(`### Kutipan`);
      for (const q of quotes) {
        const refParts: string[] = [];
        const pageVal = q.pageLabel ?? q.pageNumber;
        if (pageVal) refParts.push(`Hal. ${pageVal}`);
        if (q.chapter) refParts.push(q.chapter);
        const ref = refParts.length > 0 ? ` — ${refParts.join(', ')}` : '';
        lines.push(`> "${q.content}"${ref}`);
        lines.push(``);
      }
    }
  }

  return lines.join('\n');
}

export function downloadMarkdown(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
