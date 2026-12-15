import type { Book, ReadingSession } from '../db/db';
import { calculatePagesPerHour, toLocalDateKey } from './format';

export interface SummaryStats {
  pagesThisMonth: number;
  totalPagesAllTime: number;
  totalDurationSeconds: number;
  averagePagesPerHour: number | null;
}

export function computeSummaryStats(sessions: ReadingSession[]): SummaryStats {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  let pagesThisMonth = 0;
  let totalPagesAllTime = 0;
  let totalDurationSeconds = 0;
  let speedPages = 0;
  let speedSeconds = 0;

  for (const s of sessions) {
    const delta = Math.max(0, s.endPage - s.startPage);
    totalPagesAllTime += delta;
    totalDurationSeconds += Math.max(0, s.durationSeconds);

    const startedDate = new Date(s.startedAt);
    if (
      startedDate.getFullYear() === currentYear &&
      startedDate.getMonth() === currentMonth
    ) {
      pagesThisMonth += delta;
    }

    if (delta > 0 && s.durationSeconds > 0) {
      speedPages += delta;
      speedSeconds += s.durationSeconds;
    }
  }

  return {
    pagesThisMonth,
    totalPagesAllTime,
    totalDurationSeconds,
    averagePagesPerHour: calculatePagesPerHour(speedPages, speedSeconds),
  };
}

export interface BookEta {
  remainingPages: number;
  speedPph: number | null;
  etaHours: number | null;
  usedBookSpeed: boolean;
}

export function computeBookEta(
  book: Book,
  bookSessions: ReadingSession[],
  globalAvgPph: number | null,
): BookEta {
  const remainingPages = Math.max(0, book.totalPages - book.currentPage);
  let bookPages = 0;
  let bookSeconds = 0;

  for (const s of bookSessions) {
    const delta = Math.max(0, s.endPage - s.startPage);
    if (delta > 0 && s.durationSeconds > 0) {
      bookPages += delta;
      bookSeconds += s.durationSeconds;
    }
  }

  const bookAvgPph = calculatePagesPerHour(bookPages, bookSeconds);
  const speedPph = bookAvgPph ?? globalAvgPph;
  const usedBookSpeed = bookAvgPph !== null;

  const etaHours =
    remainingPages === 0
      ? 0
      : speedPph !== null && speedPph > 0
        ? remainingPages / speedPph
        : null;

  return {
    remainingPages,
    speedPph,
    etaHours,
    usedBookSpeed,
  };
}

export interface HeatmapDay {
  dateKey: string;
  label: string;
  durationSeconds: number;
  pagesRead: number;
  sessionCount: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StreakAndHeatmap {
  currentStreak: number;
  longestStreak: number;
  heatmap: HeatmapDay[];
}

function getLocalMidnightMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function computeStreakAndHeatmap(
  sessions: ReadingSession[],
  days = 30,
): StreakAndHeatmap {
  const byDay = new Map<
    string,
    { durationSeconds: number; pagesRead: number; sessionCount: number }
  >();

  for (const s of sessions) {
    const key = toLocalDateKey(s.startedAt);
    const existing = byDay.get(key) ?? {
      durationSeconds: 0,
      pagesRead: 0,
      sessionCount: 0,
    };
    existing.durationSeconds += Math.max(0, s.durationSeconds);
    existing.pagesRead += Math.max(0, s.endPage - s.startPage);
    existing.sessionCount += 1;
    byDay.set(key, existing);
  }

  const dayMs = 86_400_000;
  const todayMidnight = getLocalMidnightMs(new Date());
  const todayKey = toLocalDateKey(todayMidnight);
  const yesterdayKey = toLocalDateKey(todayMidnight - dayMs);

  let currentStreak = 0;
  if (byDay.has(todayKey) || byDay.has(yesterdayKey)) {
    let cursor = byDay.has(todayKey) ? todayMidnight : todayMidnight - dayMs;
    while (byDay.has(toLocalDateKey(cursor))) {
      currentStreak += 1;
      cursor -= dayMs;
    }
  }

  // Longest streak across all recorded days
  const sortedDates = Array.from(byDay.keys()).sort();
  let longestStreak = 0;
  let run = 0;
  let prevMidnight: number | null = null;

  for (const key of sortedDates) {
    const [y, m, d] = key.split('-').map(Number);
    const midnight = new Date(y, m - 1, d).getTime();
    if (prevMidnight !== null && Math.round((midnight - prevMidnight) / dayMs) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevMidnight = midnight;
  }

  const formatter = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  });

  const heatmap: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const ts = todayMidnight - i * dayMs;
    const key = toLocalDateKey(ts);
    const entry = byDay.get(key);
    const durationSeconds = entry?.durationSeconds ?? 0;
    const pagesRead = entry?.pagesRead ?? 0;
    const sessionCount = entry?.sessionCount ?? 0;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (sessionCount > 0) {
      if (durationSeconds >= 3600 || pagesRead >= 40) level = 4;
      else if (durationSeconds >= 1800 || pagesRead >= 20) level = 3;
      else if (durationSeconds >= 600 || pagesRead >= 5) level = 2;
      else level = 1;
    }

    heatmap.push({
      dateKey: key,
      label: formatter.format(new Date(ts)),
      durationSeconds,
      pagesRead,
      sessionCount,
      level,
    });
  }

  return {
    currentStreak,
    longestStreak,
    heatmap,
  };
}
