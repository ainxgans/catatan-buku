import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db/db';
import {
  computeBookEta,
  computeStreakAndHeatmap,
  computeSummaryStats,
  type HeatmapDay,
} from '../utils/stats';
import {
  calculateProgressPercent,
  formatDurationHuman,
  formatEtaHours,
} from '../utils/format';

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
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

  const summary = useMemo(
    () => computeSummaryStats(sessions ?? []),
    [sessions],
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
        <div className="h-28 animate-pulse rounded-lg bg-elevated" />
        <div className="h-44 animate-pulse rounded-lg bg-elevated" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-[2rem] font-medium leading-[1.08] tracking-[-0.03em] text-ink">
          Statistik
        </h1>
      </header>

      <section className="grid grid-cols-2 divide-y divide-line border-y border-line sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="py-5 pr-4 sm:py-6">
          <p className="font-serif text-[2rem] font-normal leading-tight text-ink tabular-nums">
            {summary.pagesThisMonth}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Bulan ini</p>
          <p className="text-[13px] text-ink-muted">halaman dibaca</p>
        </div>

        <div className="border-l border-line py-5 pl-4 sm:border-l-0 sm:px-4 sm:py-6">
          <p className="font-serif text-[2rem] font-normal leading-tight text-ink tabular-nums">
            {summary.totalPagesAllTime}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Total halaman</p>
          <p className="text-[13px] text-ink-muted">sepanjang waktu</p>
        </div>

        <div className="py-5 pr-4 sm:px-4 sm:py-6">
          <p className="font-serif text-[2rem] font-normal leading-tight text-ink tabular-nums">
            {formatDurationHuman(summary.totalDurationSeconds)}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Total waktu</p>
          <p className="text-[13px] text-ink-muted tabular-nums">
            {sessions.length} sesi tercatat
          </p>
        </div>

        <div className="border-l border-line py-5 pl-4 sm:border-l-0 sm:py-6 sm:pl-4">
          <p className="font-serif text-[2rem] font-normal leading-tight text-ink tabular-nums">
            {summary.averagePagesPerHour !== null
              ? `${summary.averagePagesPerHour.toFixed(1)}`
              : '-'}
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">Kecepatan</p>
          <p className="text-[13px] text-ink-muted">halaman / jam</p>
        </div>
      </section>

      <section className="space-y-4 border-b border-line pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-[18px] font-semibold text-ink tabular-nums">
              Streak {currentStreak} hari
            </h2>
            <span className="text-[13px] text-ink-secondary tabular-nums">
              Terpanjang {longestStreak} hari
            </span>
          </div>
          <span className="text-[13px] text-ink-muted">30 hari terakhir</span>
        </div>

        <div
          className="grid grid-cols-10 gap-1.5 sm:gap-2"
          role="grid"
          aria-label="Aktivitas membaca 30 hari"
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
                  isSelected ? 'ring-2 ring-accent ring-offset-1 ring-offset-bg' : ''
                }`}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-muted">
          <span className="tabular-nums">
            {selectedDay
              ? `${selectedDay.label}: ${selectedDay.pagesRead} hal · ${formatDurationHuman(selectedDay.durationSeconds)} (${selectedDay.sessionCount} sesi)`
              : 'Ketuk kotak untuk detail hari'}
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
        <h2 className="text-[18px] font-semibold text-ink">Estimasi selesai</h2>

        {readingBooksWithEta.length === 0 ? (
          <p className="py-10 text-center text-[15px] text-ink-secondary">
            Tidak ada buku berstatus &ldquo;Sedang Dibaca&rdquo;.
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
                  className="group -mx-2 block space-y-2.5 rounded-lg px-2 py-4 transition-colors duration-200 ease-out hover:bg-elevated/45"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-serif text-[18px] font-medium text-ink transition-colors duration-200 ease-out group-hover:text-accent">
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
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
