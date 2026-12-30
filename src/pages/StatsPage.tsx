import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { CheckCircle2, Target } from 'lucide-react';
import { db } from '../db/db';
import {
  computeBookEta,
  computeDailyGoalProgress,
  computeStreakAndHeatmap,
  computeSummaryStats,
  computeYearlyGoalProgress,
  type HeatmapDay,
} from '../utils/stats';
import {
  calculateProgressPercent,
  formatDurationHuman,
  formatEtaHours,
} from '../utils/format';
import { BookCover } from '../components/BookCover';
import { GoalSettingsModal } from '../components/GoalSettingsModal';

const HEATMAP_COLORS: Record<HeatmapDay['level'], string> = {
  0: 'bg-elevated border-line',
  1: 'bg-accent/25 border-accent/20',
  2: 'bg-accent/50 border-accent/30',
  3: 'bg-accent/75 border-accent/50',
  4: 'bg-accent border-accent',
};

export function StatsPage() {
  const books = useLiveQuery(() => db.books.toArray(), []);
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const goals = useLiveQuery(() => db.goals.get('default'), []);
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const summary = useMemo(
    () => computeSummaryStats(sessions ?? []),
    [sessions],
  );

  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(sessions ?? [], goals),
    [sessions, goals],
  );

  const yearlyGoal = useMemo(
    () => computeYearlyGoalProgress(books ?? [], goals),
    [books, goals],
  );

  const { currentStreak, longestStreak, heatmap } = useMemo(
    () => computeStreakAndHeatmap(sessions ?? [], 30),
    [sessions],
  );

  const readingBooksWithEta = useMemo(() => {
    if (!books) return [];
    const reading = books.filter((b) => b.status === 'reading');
    return reading.map((book) => {
      const bookSessions = (sessions ?? []).filter((s) => s.bookId === book.id);
      const eta = computeBookEta(book, bookSessions, summary.averagePagesPerHour);
      return { book, eta };
    });
  }, [books, sessions, summary.averagePagesPerHour]);

  if (books === undefined || sessions === undefined) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-36 animate-pulse rounded-lg bg-elevated" />
        <div className="h-28 animate-pulse rounded-xl bg-elevated" />
        <div className="h-44 animate-pulse rounded-xl bg-elevated" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-[clamp(2rem,4vw,2.625rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
          Statistik
        </h1>
      </header>

      <section
        aria-label="Ringkasan bacaan"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4"
      >
        <div className="bg-card p-4 sm:p-6">
          <p className="font-serif text-[clamp(1.625rem,4vw,2.25rem)] font-normal leading-tight text-ink tabular-nums">
            {summary.pagesThisMonth}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Bulan ini</p>
          <p className="text-[13px] text-ink-muted">halaman dibaca</p>
        </div>

        <div className="bg-card p-4 sm:p-6">
          <p className="font-serif text-[clamp(1.625rem,4vw,2.25rem)] font-normal leading-tight text-ink tabular-nums">
            {summary.totalPagesAllTime}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Total halaman</p>
          <p className="text-[13px] text-ink-muted">sepanjang waktu</p>
        </div>

        <div className="bg-card p-4 sm:p-6">
          <p className="font-serif text-[clamp(1.625rem,4vw,2.25rem)] font-normal leading-tight text-ink tabular-nums">
            {formatDurationHuman(summary.totalDurationSeconds)}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Total waktu</p>
          <p className="text-[13px] text-ink-muted tabular-nums">
            {sessions.length} sesi tercatat
          </p>
        </div>

        <div className="bg-card p-4 sm:p-6">
          <p className="font-serif text-[clamp(1.625rem,4vw,2.25rem)] font-normal leading-tight text-ink tabular-nums">
            {summary.averagePagesPerHour !== null
              ? `${summary.averagePagesPerHour.toFixed(1)}`
              : '-'}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Kecepatan</p>
          <p className="text-[13px] text-ink-muted">halaman / jam</p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-[20px] font-medium text-ink">
            Target membaca
          </h2>
          <button
            type="button"
            onClick={() => setGoalModalOpen(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
          >
            <Target className="h-3.5 w-3.5 text-accent" />
            <span>Atur target</span>
          </button>
        </div>

        {!dailyGoal.active && !yearlyGoal.active ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card px-5 py-4">
            <p className="text-[15px] text-ink-secondary">
              Belum ada target baca aktif. Pasang target harian atau tahunan agar
              ritme membaca lebih konsisten.
            </p>
            <button
              type="button"
              onClick={() => setGoalModalOpen(true)}
              className="min-h-10 shrink-0 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover"
            >
              Pasang target
            </button>
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 ${
              dailyGoal.active && yearlyGoal.active ? 'sm:grid-cols-2' : ''
            }`}
          >
            {dailyGoal.active && (
              <div className="space-y-3 rounded-xl border border-line bg-card p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-secondary">
                    Target hari ini
                  </p>
                  {dailyGoal.achieved ? (
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tercapai
                    </span>
                  ) : (
                    <span className="text-[13px] font-medium text-ink-muted tabular-nums">
                      {dailyGoal.percent}%
                    </span>
                  )}
                </div>
                <p className="font-serif text-[26px] font-normal leading-tight text-ink tabular-nums">
                  {dailyGoal.current}{' '}
                  <span className="font-sans text-[15px] text-ink-muted">
                    / {dailyGoal.target} {dailyGoal.unit === 'minutes' ? 'mnt' : 'hal'}
                  </span>
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                      dailyGoal.achieved ? 'bg-success-solid' : 'bg-accent'
                    }`}
                    style={{ width: `${dailyGoal.percent}%` }}
                  />
                </div>
              </div>
            )}

            {yearlyGoal.active && (
              <div className="space-y-3 rounded-xl border border-line bg-card p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink-secondary">
                    Target tahun {yearlyGoal.year}
                  </p>
                  <span
                    className={`text-[13px] font-medium ${
                      yearlyGoal.achieved
                        ? 'text-success'
                        : yearlyGoal.paceStatus === 'behind'
                          ? 'text-warning'
                          : 'text-accent'
                    }`}
                  >
                    {yearlyGoal.achieved
                      ? 'Target tercapai!'
                      : yearlyGoal.paceStatus === 'ahead'
                        ? `Lebih cepat ${yearlyGoal.paceDelta} buku`
                        : yearlyGoal.paceStatus === 'behind'
                          ? `Tertinggal ${Math.abs(yearlyGoal.paceDelta)} buku`
                          : 'Sesuai jadwal'}
                  </span>
                </div>
                <p className="font-serif text-[26px] font-normal leading-tight text-ink tabular-nums">
                  {yearlyGoal.completed}{' '}
                  <span className="font-sans text-[15px] text-ink-muted">
                    / {yearlyGoal.target} buku ({yearlyGoal.percent}%)
                  </span>
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                      yearlyGoal.achieved ? 'bg-success-solid' : 'bg-accent'
                    }`}
                    style={{ width: `${yearlyGoal.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[20px] font-medium text-ink">
            Aktivitas membaca
          </h2>
          <p className="text-[13px] text-ink-secondary tabular-nums">
            Streak{' '}
            <span className="font-medium text-accent">{currentStreak} hari</span>
            {' · '}
            Terpanjang {longestStreak} hari
          </p>
        </div>

        <div
          className="grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))] sm:gap-2"
          role="grid"
          aria-label="Aktivitas membaca 30 hari terakhir"
        >
          {heatmap.map((day) => {
            const isSelected = selectedDay?.dateKey === day.dateKey;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDay(day)}
                title={`${day.label}: ${day.pagesRead} hal (${formatDurationHuman(day.durationSeconds)})`}
                aria-label={`${day.label}: ${day.pagesRead} halaman`}
                className={`aspect-square w-full rounded-[4px] border transition-colors duration-150 ease-out ${HEATMAP_COLORS[day.level]} ${
                  isSelected ? 'ring-2 ring-accent ring-offset-1 ring-offset-card' : ''
                }`}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[13px] text-ink-muted">
          <span className="tabular-nums">
            {selectedDay
              ? `${selectedDay.label}: ${selectedDay.pagesRead} hal · ${formatDurationHuman(selectedDay.durationSeconds)} (${selectedDay.sessionCount} sesi)`
              : 'Ketuk kotak untuk detail hari · 30 hari terakhir'}
          </span>
          <div className="flex items-center gap-1.5">
            <span>Sedikit</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`inline-block h-3 w-3 rounded-[2px] border ${HEATMAP_COLORS[lvl]}`}
              />
            ))}
            <span>Banyak</span>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-serif text-[20px] font-medium text-ink">
          Estimasi selesai
        </h2>

        {readingBooksWithEta.length === 0 ? (
          <p className="border-t border-line py-10 text-center text-[15px] text-ink-secondary">
            Tidak ada buku berstatus &ldquo;Sedang dibaca&rdquo;.
          </p>
        ) : (
          <div className="divide-y divide-line border-t border-line">
            {readingBooksWithEta.map(({ book, eta }) => {
              const percent = calculateProgressPercent(
                book.currentPage,
                book.totalPages,
              );
              return (
                <Link
                  key={book.id}
                  to={`/book/${book.id}`}
                  className="group -mx-2 flex items-center gap-4 rounded-lg px-2 py-4 transition-colors duration-200 ease-out hover:bg-elevated/45"
                >
                  <BookCover title={book.title} coverUrl={book.coverUrl} size="sm" />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-serif text-[20px] font-medium leading-snug text-ink transition-colors duration-200 ease-out group-hover:text-accent">
                          {book.title}
                        </p>
                        <p className="text-[13px] text-ink-secondary tabular-nums">
                          Sisa {eta.remainingPages} hal · {percent}%
                        </p>
                      </div>
                      <span className="shrink-0 text-[15px] font-medium text-accent tabular-nums">
                        {eta.etaHours !== null ? formatEtaHours(eta.etaHours) : 'Belum ada data'}
                      </span>
                    </div>

                    <div className="h-[2px] w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <GoalSettingsModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        goals={goals}
      />
    </div>
  );
}
