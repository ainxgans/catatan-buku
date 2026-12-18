import { Outlet } from 'react-router-dom';
import { OfflineBanner } from './OfflineBanner';
import { BottomNav, TopNav } from './BottomNav';

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <OfflineBanner />
      <TopNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 md:px-8 md:pt-10 md:pb-16">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
