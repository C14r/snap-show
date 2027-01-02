import { RefObject, useEffect } from 'react';
import { PlayerSettings } from '@/types/player';

interface UseHotkeysOptions {
    isStartedRef: RefObject<boolean>;
    setupOpenRef: RefObject<boolean>;
    overviewOpenRef: RefObject<boolean>;
    isBlackoutRef: RefObject<boolean>;
    isPlayingRef: RefObject<boolean>;
    settingsRef: RefObject<PlayerSettings>;
    openSetup: () => void;
    closeSetup: () => void;
    openOverview: () => void;
    closeOverview: (resume?: boolean) => void;
    toggleBlackout: () => void;
    setPlayingState: (playing: boolean, feedback?: boolean) => void;
    showControlsTemporarily: () => void;
    handleSkipTrack: () => void;
    handleHideCurrentSlide: () => void;
    handleNextSlide: () => void;
    handlePrevSlide: () => void;
    handleJumpToTheme: (delta: number) => void;
    handleRotateCurrentSlide: (delta?: 90 | -90) => void;
    handleToggleFavoriteCurrent: () => void;
    toggleFullscreen: () => void;
    toggleMute: () => void;
}

export function useHotkeys({
    isStartedRef,
    setupOpenRef,
    overviewOpenRef,
    isBlackoutRef,
    isPlayingRef,
    settingsRef,
    openSetup,
    closeSetup,
    openOverview,
    closeOverview,
    toggleBlackout,
    setPlayingState,
    showControlsTemporarily,
    handleSkipTrack,
    handleHideCurrentSlide,
    handleNextSlide,
    handlePrevSlide,
    handleJumpToTheme,
    handleRotateCurrentSlide,
    handleToggleFavoriteCurrent,
    toggleFullscreen,
    toggleMute,
}: UseHotkeysOptions) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const tag = (target?.tagName || '').toLowerCase();
            const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

            if (e.key === 'Escape') {
                if (overviewOpenRef.current) {
                    if (inInput) return;
                    closeOverview(true);
                } else if (isBlackoutRef.current && !setupOpenRef.current) {
                    toggleBlackout();
                } else if (setupOpenRef.current && isStartedRef.current) {
                    closeSetup();
                }
                return;
            }

            if (inInput) return;

            if (e.key === 'e' || e.key === 'E') {
                e.preventDefault();
                if (setupOpenRef.current) {
                    if (isStartedRef.current) closeSetup();
                } else {
                    openSetup();
                }
                return;
            }

            if (!isStartedRef.current || setupOpenRef.current) return;

            if (e.key === 'g' || e.key === 'G') {
                e.preventDefault();
                if (overviewOpenRef.current) closeOverview(true);
                else openOverview();
                return;
            }

            if (overviewOpenRef.current) return;

            switch (e.key) {
                case ' ':
                    e.preventDefault();
                    if (isBlackoutRef.current) {
                        toggleBlackout();
                    } else {
                        setPlayingState(!isPlayingRef.current, true);
                        showControlsTemporarily();
                    }
                    break;
                case 'b':
                case 'B':
                    e.preventDefault();
                    toggleBlackout();
                    break;
                case 's':
                case 'S':
                    e.preventDefault();
                    handleSkipTrack();
                    break;
                case 'h':
                case 'H':
                    e.preventDefault();
                    handleHideCurrentSlide();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    handleNextSlide();
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    handlePrevSlide();
                    break;
                case 'PageDown':
                    e.preventDefault();
                    if (settingsRef.current.presenterKeyMode === 'slide') {
                        handleNextSlide();
                    } else {
                        handleJumpToTheme(1);
                    }
                    break;
                case 'PageUp':
                    e.preventDefault();
                    if (settingsRef.current.presenterKeyMode === 'slide') {
                        handlePrevSlide();
                    } else {
                        handleJumpToTheme(-1);
                    }
                    break;
                case 'n':
                case 'N':
                    e.preventDefault();
                    handleJumpToTheme(1);
                    break;
                case 'p':
                case 'P':
                    e.preventDefault();
                    handleJumpToTheme(-1);
                    break;
                case 'r':
                case 'R':
                    e.preventDefault();
                    handleRotateCurrentSlide(e.shiftKey ? -90 : 90);
                    break;
                case 'f':
                case 'F':
                    e.preventDefault();
                    toggleFullscreen();
                    break;
                case 'm':
                case 'M':
                    e.preventDefault();
                    toggleMute();
                    break;
                case '*':
                case 'l':
                case 'L':
                    e.preventDefault();
                    handleToggleFavoriteCurrent();
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        closeOverview,
        closeSetup,
        handleHideCurrentSlide,
        handleJumpToTheme,
        handleNextSlide,
        handlePrevSlide,
        handleRotateCurrentSlide,
        handleSkipTrack,
        handleToggleFavoriteCurrent,
        isBlackoutRef,
        isPlayingRef,
        isStartedRef,
        openOverview,
        openSetup,
        overviewOpenRef,
        setPlayingState,
        settingsRef,
        setupOpenRef,
        showControlsTemporarily,
        toggleBlackout,
        toggleFullscreen,
        toggleMute,
    ]);
}
