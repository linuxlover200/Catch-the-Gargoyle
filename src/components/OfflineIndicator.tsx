import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="stone-panel fixed bottom-20 left-3 z-40 flex items-center gap-2 rounded-md border border-[#e6be72]/40 px-3 py-1.5 text-xs font-medium text-[#f0dca8] shadow-lg sm:bottom-4 sm:left-4">
      <WifiOff className="h-3.5 w-3.5 text-[#e6be72]" />
      <span>Offline · Playing cached version</span>
    </div>
  );
}
