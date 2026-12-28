import { WifiSlashIcon } from '@phosphor-icons/react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useI18n } from '@/i18n';

export function OfflineIndicator() {
    const isOnline = useOnlineStatus();
    const { m } = useI18n();

    if (isOnline) {
        return null;
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-4 z-[70] pointer-events-none inline-flex items-center gap-2 rounded-lg bg-[#18181c]/92 border border-[#f59e0b]/40 px-3 py-1.5 text-xs font-medium text-[#fde68a] backdrop-blur-md shadow-lg"
        >
            <WifiSlashIcon size={15} weight="duotone" className="text-[#f59e0b] shrink-0" />
            <span>{m.offline.banner}</span>
        </div>
    );
}
