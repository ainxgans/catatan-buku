import Dexie, { type Table } from 'dexie';

export type BookStatus = 'tbr' | 'reading' | 'finished' | 'dnf';

export interface Book {
  id?: number;
  title: string;
  author: string;
  totalPages: number;
  currentPage: number;
  currentPageLabel?: string;
  currentLine?: number;
  lastSnippet?: string;
  status: BookStatus;
  coverUrl?: string;
  finishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type DailyGoalUnit = 'pages' | 'minutes';

export interface ReadingGoals {
  id: 'default';
  dailyUnit: DailyGoalUnit;
  dailyTarget: number;
  yearlyBooksTarget: number;
  updatedAt: number;
}

export interface ReadingSession {
  id?: number;
  bookId: number;
  startPage: number;
  startPageLabel?: string;
  endPage: number;
  endPageLabel?: string;
  endLine?: number;
  endSnippet?: string;
  durationSeconds: number;
  startedAt: number;
  endedAt: number;
}

export type NoteType = 'note' | 'quote';

export interface BookNote {
  id?: number;
  bookId: number;
  chapter: string;
  pageNumber?: number;
  pageLabel?: string;
  type: NoteType;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export class ReadingTrackerDB extends Dexie {
  books!: Table<Book, number>;
  sessions!: Table<ReadingSession, number>;
  notes!: Table<BookNote, number>;
  goals!: Table<ReadingGoals, 'default'>;

  constructor() {
    super('ReadingTrackerDB');
    this.version(1).stores({
      books: '++id, title, status, updatedAt',
      sessions: '++id, bookId, startedAt',
      notes: '++id, bookId, chapter, type, createdAt',
    });
    this.version(2).stores({
      books: '++id, title, status, updatedAt',
      sessions: '++id, bookId, startedAt',
      notes: '++id, bookId, chapter, type, createdAt',
      goals: 'id',
    });
  }
}

export const db = new ReadingTrackerDB();

export const DATA_CHANGED_EVENT = 'catatan-buku:data-changed';

export function notifyLocalDataChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  }
}

export async function clearAllLocalData(): Promise<void> {
  await db.transaction('rw', db.books, db.sessions, db.notes, db.goals, async () => {
    await Promise.all([
      db.books.clear(),
      db.sessions.clear(),
      db.notes.clear(),
      db.goals.clear(),
    ]);
  });
}

export type NewBookInput = Omit<Book, 'id' | 'createdAt' | 'updatedAt'>;

export async function createBook(data: NewBookInput): Promise<number> {
  const now = Date.now();
  const id = await db.books.add({
    ...data,
    ...(data.status === 'finished' && data.finishedAt === undefined
      ? { finishedAt: now }
      : {}),
    createdAt: now,
    updatedAt: now,
  });
  notifyLocalDataChanged();
  return id;
}

export async function updateBook(
  id: number,
  changes: Partial<Omit<Book, 'id' | 'createdAt'>>,
): Promise<number> {
  const count = await db.transaction('rw', db.books, async () => {
    const existing = await db.books.get(id);
    if (!existing) return 0;

    const now = Date.now();
    const nextChanges: Partial<Omit<Book, 'id' | 'createdAt'>> = {
      ...changes,
      updatedAt: now,
    };

    if (changes.status === 'finished' && changes.finishedAt === undefined) {
      nextChanges.finishedAt = existing.finishedAt ?? now;
    } else if (changes.status !== undefined && changes.status !== 'finished') {
      nextChanges.finishedAt = undefined;
    }

    return db.books.update(id, nextChanges);
  });
  notifyLocalDataChanged();
  return count;
}

export async function deleteBookCascade(id: number): Promise<void> {
  await db.transaction('rw', db.books, db.sessions, db.notes, async () => {
    await db.sessions.where('bookId').equals(id).delete();
    await db.notes.where('bookId').equals(id).delete();
    await db.books.delete(id);
  });
  notifyLocalDataChanged();
}

export interface RecordSessionInput {
  bookId: number;
  startPage: number;
  startPageLabel?: string;
  endPage: number;
  endPageLabel?: string;
  endLine?: number;
  endSnippet?: string;
  durationSeconds: number;
  startedAt: number;
  endedAt: number;
  markFinished?: boolean;
  updateBookProgress?: boolean;
}

export async function recordReadingSession(input: RecordSessionInput): Promise<number> {
  const {
    bookId,
    startPage,
    startPageLabel,
    endPage,
    endPageLabel,
    endLine,
    endSnippet,
    durationSeconds,
    startedAt,
    endedAt,
    markFinished,
    updateBookProgress = true,
  } = input;

  const sessionId = await db.transaction('rw', db.books, db.sessions, async () => {
    const book = await db.books.get(bookId);
    if (!book) {
      throw new Error('Buku tidak ditemukan');
    }

    const insertedId = await db.sessions.add({
      bookId,
      startPage,
      startPageLabel,
      endPage,
      endPageLabel,
      endLine,
      endSnippet,
      durationSeconds: Math.max(0, Math.round(durationSeconds)),
      startedAt,
      endedAt,
    });

    const nextUpdatedAt = Math.max(book.updatedAt, endedAt);
    if (updateBookProgress !== false) {
      const nextStatus: BookStatus = markFinished
        ? 'finished'
        : book.status === 'tbr'
          ? 'reading'
          : book.status;

      await db.books.update(bookId, {
        currentPage: endPage,
        currentPageLabel: endPageLabel,
        currentLine: endLine,
        lastSnippet: endSnippet,
        status: nextStatus,
        finishedAt:
          nextStatus === 'finished' ? (book.finishedAt ?? endedAt) : book.finishedAt,
        updatedAt: nextUpdatedAt,
      });
    } else if (markFinished) {
      await db.books.update(bookId, {
        status: 'finished',
        finishedAt: book.finishedAt ?? endedAt,
        updatedAt: nextUpdatedAt,
      });
    }

    return insertedId;
  });
  notifyLocalDataChanged();
  return sessionId;
}

export async function getReadingGoals(): Promise<ReadingGoals | undefined> {
  return db.goals.get('default');
}

export async function saveReadingGoals(input: {
  dailyUnit: DailyGoalUnit;
  dailyTarget: number;
  yearlyBooksTarget: number;
}): Promise<ReadingGoals> {
  const record: ReadingGoals = {
    id: 'default',
    dailyUnit: input.dailyUnit === 'minutes' ? 'minutes' : 'pages',
    dailyTarget: Math.max(0, Math.floor(Number.isFinite(input.dailyTarget) ? input.dailyTarget : 0)),
    yearlyBooksTarget: Math.max(
      0,
      Math.floor(Number.isFinite(input.yearlyBooksTarget) ? input.yearlyBooksTarget : 0),
    ),
    updatedAt: Date.now(),
  };
  await db.goals.put(record);
  notifyLocalDataChanged();
  return record;
}

export async function deleteReadingSession(id: number): Promise<void> {
  await db.sessions.delete(id);
  notifyLocalDataChanged();
}

export type NewBookNoteInput = Omit<BookNote, 'id' | 'createdAt' | 'updatedAt'>;

export async function createBookNote(data: NewBookNoteInput): Promise<number> {
  const now = Date.now();
  const id = await db.notes.add({
    ...data,
    chapter: data.chapter.trim() || 'Umum',
    createdAt: now,
    updatedAt: now,
  });
  notifyLocalDataChanged();
  return id;
}

export async function updateBookNote(
  id: number,
  changes: Partial<Omit<BookNote, 'id' | 'bookId' | 'createdAt'>>,
): Promise<number> {
  const count = await db.notes.update(id, {
    ...changes,
    ...(changes.chapter !== undefined ? { chapter: changes.chapter.trim() || 'Umum' } : {}),
    updatedAt: Date.now(),
  });
  notifyLocalDataChanged();
  return count;
}

export async function deleteBookNote(id: number): Promise<void> {
  await db.notes.delete(id);
  notifyLocalDataChanged();
}
