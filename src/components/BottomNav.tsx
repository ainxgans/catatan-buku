import { Link, NavLink } from 'react-router-dom';
import { BookOpen, Timer, BarChart3, Settings } from 'lucide-react';
import { useTimerContext } from '../context/TimerContext';
import { formatClock } from '../utils/format';

const NAV_ITEMS = [
  { to: '/', label: 'Buku', icon: BookOpen, end: true },
  { to: '/timer', label: 'Baca', icon: Timer, end: false },
  { to: '/stats', label: 'Statistik', icon: BarChart3, end: false },
  { to: '/settings', label: 'Pengaturan', icon: Settings, end: false },
];

function formatCompactTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 3600) {
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return formatClock(safe);
}

export function TopNav() {
  const { timerState, elapsedSeconds } = useTimerContext();
  const isTimerActive = Boolean(timerState?.isRunning);

  return (
    <header className="sticky top-0 z-30 hidden border-b border-line/80 bg-bg/88 backdrop-blur-md md:block">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-6 px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-serif text-[1.375rem] font-semibold tracking-[-0.025em] text-ink transition-colors duration-200 ease-out hover:text-accent"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5 shrink-0 text-accent"
          >
            <path
              d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11a1 1 0 0 1 1 1v16a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 1 3 15.5v-10Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M21 5.5A2.5 2.5 0 0 0 18.5 3H13a1 1 0 0 0-1 1v16a2 2 0 0 1 2-2h4.5A2.5 2.5 0 0 0 21 15.5v-10Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 3v6.5L17 8.25 18.5 9.5V3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span>Catatan Buku</span>
        </Link>

        <nav aria-label="Navigasi utama" className="flex items-center gap-7">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative inline-flex h-16 items-center gap-2 text-[15px] font-medium transition-colors duration-200 ease-out ${
                  isActive ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{label}</span>
                  {to === '/timer' && isTimerActive && (
                    <span className="text-[13px] font-medium text-accent tabular-nums">
                      {formatCompactTimer(elapsedSeconds)}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { timerState } = useTimerContext();
  const isTimerActive = Boolean(timerState?.isRunning);

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-1.5 text-[13px] font-medium transition-colors duration-200 ease-out ${
                isActive ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />
                )}
                <Icon
                  className={`h-5 w-5 ${
                    to === '/timer' && isTimerActive && !isActive ? 'text-accent' : ''
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
