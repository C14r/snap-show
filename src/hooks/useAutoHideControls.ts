import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

const AUTO_HIDE_DELAY_MS = 2800;

interface UseAutoHideControlsOptions {
    isStartedRef: RefObject<boolean>;
    setupOpenRef: RefObject<boolean>;
    overviewOpenRef: RefObject<boolean>;
}

export function useAutoHideControls({
    isStartedRef,
    setupOpenRef,
    overviewOpenRef,
}: UseAutoHideControlsOptions) {
    const [controlsVisible, setControlsVisible] = useState<boolean>(false);
    const [cursorHidden, setCursorHidden] = useState<boolean>(false);

    const hideControlsTimerRef = useRef<number | null>(null);
    const controlsVisibleRef = useRef<boolean>(controlsVisible);
    const mobileMenuOpenRef = useRef<boolean>(false);

    controlsVisibleRef.current = controlsVisible;

    const clearHideTimer = useCallback(() => {
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
            hideControlsTimerRef.current = null;
        }
    }, []);

    useEffect(() => clearHideTimer, [clearHideTimer]);

    const setControlsVisibleSync = useCallback((visible: boolean) => {
        setControlsVisible(visible);
        controlsVisibleRef.current = visible;
    }, []);

    const showControlsTemporarily = useCallback(() => {
        if (!isStartedRef.current) return;
        setControlsVisibleSync(true);
        setCursorHidden(false);
        clearHideTimer();
        if (mobileMenuOpenRef.current) return;
        hideControlsTimerRef.current = window.setTimeout(() => {
            if (!setupOpenRef.current && !overviewOpenRef.current && !mobileMenuOpenRef.current) {
                setControlsVisibleSync(false);
                setCursorHidden(true);
            }
        }, AUTO_HIDE_DELAY_MS);
    }, [clearHideTimer, isStartedRef, overviewOpenRef, setControlsVisibleSync, setupOpenRef]);

    const hideControlsImmediately = useCallback(() => {
        if (mobileMenuOpenRef.current) return;
        clearHideTimer();
        setControlsVisibleSync(false);
        setCursorHidden(true);
    }, [clearHideTimer, setControlsVisibleSync]);

    const handleToggleControls = useCallback(() => {
        if (!isStartedRef.current) return;
        if (controlsVisibleRef.current) {
            hideControlsImmediately();
        } else {
            showControlsTemporarily();
        }
    }, [hideControlsImmediately, isStartedRef, showControlsTemporarily]);

    const handleControlsMenuOpenChange = useCallback(
        (open: boolean) => {
            mobileMenuOpenRef.current = open;
            if (open) {
                clearHideTimer();
                setControlsVisibleSync(true);
                setCursorHidden(false);
            } else {
                showControlsTemporarily();
            }
        },
        [clearHideTimer, setControlsVisibleSync, showControlsTemporarily]
    );

    const resetControls = useCallback(() => {
        clearHideTimer();
        setControlsVisibleSync(false);
    }, [clearHideTimer, setControlsVisibleSync]);

    useEffect(() => {
        const onMove = (e: MouseEvent) => {
            if (e.movementX === 0 && e.movementY === 0) return;
            showControlsTemporarily();
        };
        const onTouchStart = (e: TouchEvent) => {
            const target = e.target as HTMLElement | null;
            if (controlsVisibleRef.current && target?.closest('footer[data-control-bar="true"]')) {
                showControlsTemporarily();
            }
        };
        window.addEventListener('mousemove', onMove, { passive: true });
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('touchstart', onTouchStart);
        };
    }, [showControlsTemporarily]);

    return {
        controlsVisible,
        cursorHidden,
        setCursorHidden,
        setControlsVisibleSync,
        hideControlsTimerRef,
        clearHideTimer,
        showControlsTemporarily,
        handleToggleControls,
        handleControlsMenuOpenChange,
        resetControls,
    };
}
