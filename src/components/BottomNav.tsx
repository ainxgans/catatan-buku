import { Link, NavLink } from 'react-router-dom';
import { BookOpen, Timer, BarChart3, Settings } from 'lucide-react';
import { useTimerContext } from '../context/TimerContext';

const NAV_ITEMS = [
  { to: '/', label: 'Buku', icon: BookOpen, end: true },
  { to: '/timer', label: 'Baca', icon: Timer, end: false },
  { to: '/stats', label: 'Statistik', icon: BarChart3, end: false },
  { to: '/settings', label: 'Pengaturan', icon: Settings, end: false },
];

export function TopNav() {
  const { timerState } = useTimerContext();
  const isTimerActive = Boolean(timerState?.isRunning);

  return (
    <header className="sticky top-0 z-30 hidden border-b border-line bg-bg/92 backdrop-blur-md md:block">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-6 px-8">
        <Link
          to="/"
          className="font-serif text-[1.25rem] font-semibold tracking-[-0.02em] text-ink transition-colors duration-200 ease-out hover:text-accent"
        >
          Catatan Buku
        </Link>

        <nav aria-label="Navigasi utama" className="flex items-center gap-6">
          {NAV_ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative inline-flex h-14 items-center gap-1.5 text-[15px] font-medium transition-colors duration-200 ease-out ${
                  isActive ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{label}</span>
                  {to === '/timer' && isTimerActive && (
                    <span
                      aria-label="Timer aktif"
                      className="h-2 w-2 rounded-full bg-success"
                    />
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
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                  {to === '/timer' && isTimerActive && (
                    <span
                      aria-label="Timer aktif"
                      className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-success ring-2 ring-bg"
                    />
                  )}
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
