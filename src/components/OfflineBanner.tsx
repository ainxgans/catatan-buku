import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-warning/25 bg-warning-soft px-3 py-2 text-[13px] font-medium text-warning"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode offline, perubahan tetap tersimpan di perangkat ini.</span>
    </div>
  );
}
