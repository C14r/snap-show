import { useEffect, useRef } from 'react';

export function useWakeLock(active: boolean) {
    const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

    useEffect(() => {
        let cancelled = false;
        const nav = navigator as Navigator & {
            wakeLock?: {
                request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
            };
        };

        const releaseWakeLock = () => {
            if (wakeLockRef.current) {
                wakeLockRef.current.release().catch(() => {});
                wakeLockRef.current = null;
            }
        };

        const requestWakeLock = async () => {
            if (!nav.wakeLock || cancelled) return;
            if (!active || document.visibilityState !== 'visible') {
                releaseWakeLock();
                return;
            }
            if (wakeLockRef.current) return;
            try {
                const sentinel = await nav.wakeLock.request('screen');
                if (cancelled) {
                    sentinel.release().catch(() => {});
                } else {
                    wakeLockRef.current = sentinel;
                }
            } catch {
                // Ignore if denied or unavailable in iframe/browser
            }
        };

        requestWakeLock();

        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                requestWakeLock();
            } else {
                releaseWakeLock();
            }
        };
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisibility);
            releaseWakeLock();
        };
    }, [active]);
}
