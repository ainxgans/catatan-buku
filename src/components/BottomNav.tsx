import { NavLink } from 'react-router-dom';
import { BookOpen, Timer, BarChart3, Settings } from 'lucide-react';
import { useTimerContext } from '../context/TimerContext';

const NAV_ITEMS = [
  { to: '/', label: 'Buku', icon: BookOpen, end: true },
  { to: '/timer', label: 'Baca', icon: Timer, end: false },
  { to: '/stats', label: 'Statistik', icon: BarChart3, end: false },
  { to: '/settings', label: 'Pengaturan', icon: Settings, end: false },
];

export function BottomNav() {
  const { timerState } = useTimerContext();
  const isTimerActive = Boolean(timerState?.isRunning);

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-1.5 text-[11px] font-medium transition ${
                isActive ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.9} />
                  {to === '/timer' && isTimerActive && (
                    <span
                      aria-label="Timer aktif"
                      className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-success ring-2 ring-card"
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
