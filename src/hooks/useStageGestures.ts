import { useEffect, useRef } from 'react';
import { SequenceSlide } from '@/types/player';

interface UseStageGesturesOptions {
    slide: SequenceSlide | null;
    isBlackout: boolean;
    controlsVisible: boolean;
    stageClickNav: boolean;
    onPrevSlide: () => void;
    onNextSlide: () => void;
    onToggleControls: () => void;
    onShowControls: () => void;
    onToggleFullscreen: () => void;
}

export function useStageGestures({
    slide,
    isBlackout,
    controlsVisible,
    stageClickNav,
    onPrevSlide,
    onNextSlide,
    onToggleControls,
    onShowControls,
    onToggleFullscreen,
}: UseStageGesturesOptions) {
    const clickTimerRef = useRef<number | null>(null);
    const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
    const lastTouchTimeRef = useRef<number>(0);
    const touchSwipedRef = useRef<boolean>(false);

    useEffect(() => {
        return () => {
            if (clickTimerRef.current !== null) {
                window.clearTimeout(clickTimerRef.current);
            }
        };
    }, []);

    const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
        lastTouchTimeRef.current = Date.now();
        touchSwipedRef.current = false;
        if (e.touches.length !== 1) {
            touchStartRef.current = null;
            return;
        }
        const t = e.touches[0];
        touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    };

    const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
        lastTouchTimeRef.current = Date.now();
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || !slide || isBlackout || e.changedTouches.length !== 1) return;

        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        const dt = Date.now() - start.time;

        if (dt < 600 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            touchSwipedRef.current = true;
            if (dx < 0) onNextSlide();
            else onPrevSlide();
        }
    };

    const handleStageClick = (e: React.MouseEvent<HTMLElement>) => {
        if (!slide || isBlackout) return;
        if (touchSwipedRef.current) {
            touchSwipedRef.current = false;
            return;
        }

        const isRecentTouch = Date.now() - lastTouchTimeRef.current < 650;
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);

        if (isRecentTouch && !controlsVisible) {
            onShowControls();
            return;
        }

        if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
        }

        clickTimerRef.current = window.setTimeout(
            () => {
                clickTimerRef.current = null;
                if (!stageClickNav || (relX >= 0.35 && relX <= 0.65)) {
                    onToggleControls();
                } else if (relX < 0.35) {
                    onPrevSlide();
                } else {
                    onNextSlide();
                }
            },
            isRecentTouch ? 0 : 210
        );
    };

    const handleStageDoubleClick = () => {
        if (Date.now() - lastTouchTimeRef.current < 650) return;
        if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
        }
        if (!slide) return;
        onToggleFullscreen();
    };

    return {
        handleTouchStart,
        handleTouchEnd,
        handleStageClick,
        handleStageDoubleClick,
    };
}
