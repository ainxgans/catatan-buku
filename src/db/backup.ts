import { db, type Book, type BookNote, type ReadingSession } from './db';
import { toLocalDateKey } from '../utils/format';

export interface BackupPayload {
  version: number;
  app: string;
  exportedAt: number;
  data: {
    books: Book[];
    sessions: ReadingSession[];
    notes: BookNote[];
  };
}

export async function exportBackupJson(): Promise<void> {
  const [books, sessions, notes] = await Promise.all([
    db.books.toArray(),
    db.sessions.toArray(),
    db.notes.toArray(),
  ]);

  const payload: BackupPayload = {
    version: 1,
    app: 'catatan-buku',
    exportedAt: Date.now(),
    data: { books, sessions, notes },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `reading-tracker-backup-${toLocalDateKey(Date.now())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function validateBackupFile(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format file JSON tidak valid.');
  }

  const obj = raw as Partial<BackupPayload>;
  if (!obj.data || typeof obj.data !== 'object') {
    throw new Error('Struktur cadangan tidak memiliki objek "data".');
  }

  const { books, sessions, notes } = obj.data as Partial<BackupPayload['data']>;
  if (!Array.isArray(books) || !Array.isArray(sessions) || !Array.isArray(notes)) {
    throw new Error('Data cadangan harus berisi array books, sessions, dan notes.');
  }

  for (const b of books) {
    if (
      !b ||
      typeof b.title !== 'string' ||
      typeof b.author !== 'string' ||
      typeof b.totalPages !== 'number' ||
      typeof b.currentPage !== 'number' ||
      typeof b.status !== 'string'
    ) {
      throw new Error('Salah satu data buku tidak valid.');
    }
  }

  for (const s of sessions) {
    if (
      !s ||
      typeof s.bookId !== 'number' ||
      typeof s.startPage !== 'number' ||
      typeof s.endPage !== 'number' ||
      typeof s.durationSeconds !== 'number'
    ) {
      throw new Error('Salah satu data sesi baca tidak valid.');
    }
  }

  for (const n of notes) {
    if (
      !n ||
      typeof n.bookId !== 'number' ||
      typeof n.content !== 'string' ||
      (n.type !== 'note' && n.type !== 'quote')
    ) {
      throw new Error('Salah satu data catatan/kutipan tidak valid.');
    }
  }

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    app: typeof obj.app === 'string' ? obj.app : 'catatan-buku',
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
    data: { books, sessions, notes },
  };
}

export async function importBackupData(
  payload: BackupPayload,
  mode: 'replace' | 'merge',
): Promise<void> {
  const { books, sessions, notes } = payload.data;

  await db.transaction('rw', db.books, db.sessions, db.notes, async () => {
    if (mode === 'replace') {
      await Promise.all([db.books.clear(), db.sessions.clear(), db.notes.clear()]);
      if (books.length > 0) await db.books.bulkAdd(books);
      if (sessions.length > 0) await db.sessions.bulkAdd(sessions);
      if (notes.length > 0) await db.notes.bulkAdd(notes);
      return;
    }

    // Merge mode: insert books with new IDs and remap child bookId references
    const bookIdMap = new Map<number, number>();
    for (const book of books) {
      const oldId = book.id;
      const { id: _ignored, ...rest } = book;
      const newId = await db.books.add(rest);
      if (typeof oldId === 'number') {
        bookIdMap.set(oldId, newId);
      }
    }

    for (const session of sessions) {
      const mappedBookId = bookIdMap.get(session.bookId);
      if (mappedBookId !== undefined) {
        const { id: _ignored, ...rest } = session;
        await db.sessions.add({ ...rest, bookId: mappedBookId });
      }
    }

    for (const note of notes) {
      const mappedBookId = bookIdMap.get(note.bookId);
      if (mappedBookId !== undefined) {
        const { id: _ignored, ...rest } = note;
        await db.notes.add({ ...rest, bookId: mappedBookId });
      }
    }
  });
}
