import type { Book, DailyGoalUnit, ReadingGoals, ReadingSession } from '../db/db';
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

export interface DailyGoalProgress {
  unit: DailyGoalUnit;
  current: number;
  target: number;
  active: boolean;
  percent: number;
  achieved: boolean;
}

export function computeDailyGoalProgress(
  sessions: ReadingSession[],
  goals?: ReadingGoals,
  nowMs = Date.now(),
): DailyGoalProgress {
  const unit: DailyGoalUnit = goals?.dailyUnit === 'minutes' ? 'minutes' : 'pages';
  const target = goals && goals.dailyTarget > 0 ? Math.floor(goals.dailyTarget) : 0;
  const active = target > 0;
  const todayKey = toLocalDateKey(nowMs);

  let totalPages = 0;
  let totalSeconds = 0;
  for (const s of sessions) {
    if (toLocalDateKey(s.startedAt) === todayKey) {
      totalPages += Math.max(0, s.endPage - s.startPage);
      totalSeconds += Math.max(0, s.durationSeconds);
    }
  }

  const current = unit === 'minutes' ? Math.floor(totalSeconds / 60) : totalPages;
  const percent = active ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const achieved = active && current >= target;

  return { unit, current, target, active, percent, achieved };
}

export interface YearlyGoalProgress {
  year: number;
  completed: number;
  target: number;
  active: boolean;
  percent: number;
  achieved: boolean;
  expectedByNow: number;
  paceDelta: number;
  paceStatus: 'ahead' | 'on_track' | 'behind';
}

export function computeYearlyGoalProgress(
  books: Book[],
  goals?: ReadingGoals,
  nowDate = new Date(),
): YearlyGoalProgress {
  const year = nowDate.getFullYear();
  const target =
    goals && goals.yearlyBooksTarget > 0 ? Math.floor(goals.yearlyBooksTarget) : 0;
  const active = target > 0;

  let completed = 0;
  for (const b of books) {
    if (b.status !== 'finished') continue;
    const finishedYear = new Date(b.finishedAt ?? b.updatedAt).getFullYear();
    if (finishedYear === year) {
      completed += 1;
    }
  }

  const startOfYear = new Date(year, 0, 1).getTime();
  const startOfNextYear = new Date(year + 1, 0, 1).getTime();
  const dayMs = 86_400_000;
  const daysInYear = Math.round((startOfNextYear - startOfYear) / dayMs);
  const todayMidnight = new Date(
    year,
    nowDate.getMonth(),
    nowDate.getDate(),
  ).getTime();
  const dayOfYear = Math.min(
    daysInYear,
    Math.max(1, Math.round((todayMidnight - startOfYear) / dayMs) + 1),
  );

  const expectedByNow = active ? target * (dayOfYear / daysInYear) : 0;
  const paceDelta = Math.round(completed - expectedByNow);
  const paceStatus: YearlyGoalProgress['paceStatus'] =
    paceDelta > 0 ? 'ahead' : paceDelta < 0 ? 'behind' : 'on_track';

  const percent = active ? Math.min(100, Math.round((completed / target) * 100)) : 0;
  const achieved = active && completed >= target;

  return {
    year,
    completed,
    target,
    active,
    percent,
    achieved,
    expectedByNow,
    paceDelta,
    paceStatus,
  };
}
