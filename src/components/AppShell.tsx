import { Outlet } from 'react-router-dom';
import { OfflineBanner } from './OfflineBanner';
import { BottomNav } from './BottomNav';

export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-bg text-ink sm:border-x sm:border-line sm:shadow-sm">
      <OfflineBanner />
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
