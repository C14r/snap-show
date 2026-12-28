import { useCallback, useEffect, useRef, useState } from 'react';

export function useToast(durationMs = 1700) {
    const [toastMsg, setToastMsg] = useState<string>('');
    const [toastVisible, setToastVisible] = useState<boolean>(false);
    const toastTimerRef = useRef<number | null>(null);

    const showToast = useCallback(
        (msg: string) => {
            setToastMsg(msg);
            setToastVisible(true);
            if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
            }
            toastTimerRef.current = window.setTimeout(() => {
                setToastVisible(false);
            }, durationMs);
        },
        [durationMs]
    );

    useEffect(() => {
        return () => {
            if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
            }
        };
    }, []);

    return { toastMsg, toastVisible, showToast };
}
