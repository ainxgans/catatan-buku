import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Flame, Clock, BookOpenCheck, Gauge, Calendar } from 'lucide-react';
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
import { Link } from 'react-router-dom';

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
      <div className="space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 animate-pulse rounded-2xl bg-elevated" />
          <div className="h-24 animate-pulse rounded-2xl bg-elevated" />
        </div>
        <div className="h-44 animate-pulse rounded-2xl bg-elevated" />
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-ink">Statistik</h1>
        <p className="text-xs text-ink-secondary">
          Ringkasan kebiasaan dan kecepatan membacamu
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <Calendar className="h-4 w-4 text-accent" />
            <span>Bulan Ini</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink tabular-nums">
            {summary.pagesThisMonth}
          </p>
          <p className="text-[11px] text-ink-muted">halaman dibaca</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <BookOpenCheck className="h-4 w-4 text-success" />
            <span>Total Halaman</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-ink tabular-nums">
            {summary.totalPagesAllTime}
          </p>
          <p className="text-[11px] text-ink-muted">sepanjang waktu</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <Clock className="h-4 w-4 text-warning" />
            <span>Total Waktu</span>
          </div>
          <p className="mt-2 text-xl font-bold text-ink tabular-nums">
            {formatDurationHuman(summary.totalDurationSeconds)}
          </p>
          <p className="text-[11px] text-ink-muted">{sessions.length} sesi tercatat</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <Gauge className="h-4 w-4 text-accent" />
            <span>Kecepatan</span>
          </div>
          <p className="mt-2 text-xl font-bold text-ink tabular-nums">
            {summary.averagePagesPerHour !== null
              ? `${summary.averagePagesPerHour.toFixed(1)}`
              : '—'}
          </p>
          <p className="text-[11px] text-ink-muted">halaman / jam</p>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-ink">
                Streak {currentStreak} hari
              </h2>
              <p className="text-xs text-ink-secondary">
                Terpanjang: {longestStreak} hari
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-ink-muted">30 hari terakhir</span>
        </div>

        <div className="grid grid-cols-10 gap-1.5" role="grid" aria-label="Aktivitas membaca 30 hari">
          {heatmap.map((day) => {
            const isSelected = selectedDay?.dateKey === day.dateKey;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDay(day)}
                title={`${day.label}: ${day.pagesRead} hal (${formatDurationHuman(day.durationSeconds)})`}
                aria-label={`${day.label}: ${day.pagesRead} halaman`}
                className={`aspect-square w-full rounded-md border transition ${HEATMAP_COLORS[day.level]} ${
                  isSelected ? 'ring-2 ring-accent ring-offset-1 ring-offset-card' : ''
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-ink-muted">
          <span>
            {selectedDay
              ? `${selectedDay.label}: ${selectedDay.pagesRead} hal • ${formatDurationHuman(selectedDay.durationSeconds)} (${selectedDay.sessionCount} sesi)`
              : 'Ketuk kotak untuk detail hari'}
          </span>
          <div className="flex items-center gap-1">
            <span>Sedikit</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`inline-block h-2.5 w-2.5 rounded-xs border ${HEATMAP_COLORS[lvl]}`}
              />
            ))}
            <span>Banyak</span>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-ink">Estimasi Selesai (ETA)</h2>

        {readingBooksWithEta.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-card/60 p-6 text-center text-xs text-ink-secondary">
            Tidak ada buku berstatus &ldquo;Sedang Dibaca&rdquo;.
          </div>
        ) : (
          <div className="space-y-2.5">
            {readingBooksWithEta.map(({ book, eta }) => {
              const percent = calculateProgressPercent(
                book.currentPage,
                book.totalPages,
              );
              return (
                <Link
                  key={book.id}
                  to={`/book/${book.id}`}
                  className="block space-y-2 rounded-2xl border border-line bg-card p-3.5 transition hover:border-accent/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {book.title}
                      </p>
                      <p className="text-xs text-ink-secondary">
                        Sisa {eta.remainingPages} hal ({percent}%)
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent tabular-nums">
                      {eta.etaHours !== null ? formatEtaHours(eta.etaHours) : 'Belum ada data'}
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-accent"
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
