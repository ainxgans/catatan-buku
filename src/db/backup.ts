import {
  db,
  notifyLocalDataChanged,
  type Book,
  type BookNote,
  type ReadingSession,
} from './db';
import type { ReadingGoalsSync } from '../utils/api';

export interface BackupPayload {
  version: number;
  app: string;
  exportedAt: number;
  data: {
    books: Book[];
    sessions: ReadingSession[];
    notes: BookNote[];
    goals?: ReadingGoalsSync;
  };
}

export function validateBackupFile(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format file JSON tidak valid.');
  }

  const obj = raw as Partial<BackupPayload>;
  if (!obj.data || typeof obj.data !== 'object') {
    throw new Error('Struktur cadangan tidak memiliki objek "data".');
  }

  const { books, sessions, notes, goals } = obj.data as Partial<BackupPayload['data']>;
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

  let validatedGoals: ReadingGoalsSync | undefined;
  if (goals !== undefined && goals !== null) {
    if (typeof goals !== 'object') {
      throw new Error('Data target membaca tidak valid.');
    }
    const g = goals as Partial<ReadingGoalsSync>;
    if (
      (g.dailyUnit !== 'pages' && g.dailyUnit !== 'minutes') ||
      typeof g.dailyTarget !== 'number' ||
      typeof g.yearlyBooksTarget !== 'number'
    ) {
      throw new Error('Data target membaca tidak valid.');
    }
    validatedGoals = {
      dailyUnit: g.dailyUnit,
      dailyTarget: Math.max(0, Math.floor(g.dailyTarget)),
      yearlyBooksTarget: Math.max(0, Math.floor(g.yearlyBooksTarget)),
      updatedAt: typeof g.updatedAt === 'number' ? g.updatedAt : Date.now(),
    };
  }

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    app: typeof obj.app === 'string' ? obj.app : 'catatan-buku',
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
    data: { books, sessions, notes, ...(validatedGoals ? { goals: validatedGoals } : {}) },
  };
}

export async function importBackupData(
  payload: BackupPayload,
  mode: 'replace' | 'merge',
  options?: { skipNotify?: boolean },
): Promise<void> {
  const { books, sessions, notes, goals } = payload.data;

  await db.transaction('rw', db.books, db.sessions, db.notes, db.goals, async () => {
    if (mode === 'replace') {
      await Promise.all([
        db.books.clear(),
        db.sessions.clear(),
        db.notes.clear(),
        db.goals.clear(),
      ]);
      if (books.length > 0) await db.books.bulkAdd(books);
      if (sessions.length > 0) await db.sessions.bulkAdd(sessions);
      if (notes.length > 0) await db.notes.bulkAdd(notes);
      if (goals) {
        await db.goals.put({ id: 'default', ...goals });
      }
      return;
    }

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

    if (goals) {
      const existingGoals = await db.goals.get('default');
      if (!existingGoals) {
        await db.goals.put({ id: 'default', ...goals });
      }
    }
  });

  if (!options?.skipNotify) {
    notifyLocalDataChanged();
  }
}
