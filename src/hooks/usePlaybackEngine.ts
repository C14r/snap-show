import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lang, formatTemplate, getMessages } from '@/i18n';
import { GeoCoords, PlayerSettings, SequenceSlide, ThemeGroup } from '@/types/player';
import { useAutoHideControls } from '@/hooks/useAutoHideControls';
import { buildSequence, findPreservedSlideIndex } from '@/utils/sequenceBuilder';
import {
    calculateSequenceProgressBase,
    formatOverallProgress,
    getUpcomingSlides,
} from '@/utils/sequenceProgress';

interface AudioController {
    setPlaybackState: (
        playing: boolean,
        isVideo: boolean,
        videoAudioMode: PlayerSettings['videoAudioMode']
    ) => void;
    syncVideoTransition: (
        isVideo: boolean,
        videoAudioMode: PlayerSettings['videoAudioMode'],
        playing: boolean
    ) => void;
    fadeOutToStop: (ms: number) => void;
    pauseImmediate: () => void;
    preparePlaylist: (shuffle: boolean, restart: boolean) => void;
    setActiveTheme?: (themeId: string | null) => void;
    skipTrack: (delta: number) => string | null;
    waitForNextBeat: (maxWaitMs?: number) => Promise<boolean>;
    cancelBeatWait: () => void;
}

interface UsePlaybackEngineOptions {
    settings: PlayerSettings;
    settingsRef: RefObject<PlayerSettings>;
    lang: Lang;
    langRef: RefObject<Lang>;
    audio: AudioController;
    videoDurations: Record<string, number>;
    themesRef: RefObject<ThemeGroup[]>;
    hiddenMediaKeysRef: RefObject<string[]>;
    favoriteMediaKeysRef: RefObject<string[]>;
    chapterMediaOrdersRef: RefObject<Record<string, string[]>>;
    mediaTimestampsRef: RefObject<Record<string, number>>;
    mediaCoordsRef: RefObject<Record<string, GeoCoords>>;
    setupOpenRef: RefObject<boolean>;
    overviewOpenRef: RefObject<boolean>;
    showToast: (msg: string) => void;
    onShowSetup: () => void;
    onCloseSetup: () => void;
}

export interface BuildSequenceOverrides {
    shuffleSeed?: number;
    hiddenKeys?: string[];
    favoriteKeys?: string[];
    chapterMediaOrders?: Record<string, string[]>;
}

export function usePlaybackEngine({
    settings,
    settingsRef,
    lang,
    langRef,
    audio,
    videoDurations,
    themesRef,
    hiddenMediaKeysRef,
    favoriteMediaKeysRef,
    chapterMediaOrdersRef,
    mediaTimestampsRef,
    mediaCoordsRef,
    setupOpenRef,
    overviewOpenRef,
    showToast,
    onShowSetup,
    onCloseSetup,
}: UsePlaybackEngineOptions) {
    const [sequence, setSequence] = useState<SequenceSlide[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(-1);
    const [transitionNonce, setTransitionNonce] = useState<number>(0);
    const [shuffleSeed, setShuffleSeed] = useState<number>(1);

    const [isStarted, setIsStarted] = useState<boolean>(false);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isStandby, setIsStandby] = useState<boolean>(false);
    const [showEnded, setShowEnded] = useState<boolean>(false);
    const [isBlackout, setIsBlackout] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [progressPct, setProgressPct] = useState<number>(0);

    const slideTimerRef = useRef<number | null>(null);
    const progressTimerRef = useRef<number | null>(null);
    const slideStartedAtRef = useRef<number>(0);
    const slideRemainingMsRef = useRef<number>(0);
    const currentDurationMsRef = useRef<number>(6000);
    const wasPlayingBeforeBlackoutRef = useRef<boolean>(false);
    const beatWaitGenRef = useRef<number>(0);

    const sequenceRef = useRef(sequence);
    const currentIndexRef = useRef(currentIndex);
    const isPlayingRef = useRef(isPlaying);
    const isStandbyRef = useRef(isStandby);
    const showEndedRef = useRef(showEnded);
    const isStartedRef = useRef(isStarted);
    const isBlackoutRef = useRef(isBlackout);
    const shuffleSeedRef = useRef(shuffleSeed);

    sequenceRef.current = sequence;
    currentIndexRef.current = currentIndex;
    isPlayingRef.current = isPlaying;
    isStandbyRef.current = isStandby;
    showEndedRef.current = showEnded;
    isStartedRef.current = isStarted;
    isBlackoutRef.current = isBlackout;
    shuffleSeedRef.current = shuffleSeed;

    const autoHide = useAutoHideControls({
        isStartedRef,
        setupOpenRef,
        overviewOpenRef,
    });
    const { showControlsTemporarily, setControlsVisibleSync, resetControls } = autoHide;

    const currentSlide =
        currentIndex >= 0 && currentIndex < sequence.length ? sequence[currentIndex] : null;

    const upcomingSlides = useMemo(
        () => getUpcomingSlides(sequence, currentIndex, 3),
        [sequence, currentIndex]
    );

    const progressBase = useMemo(
        () =>
            calculateSequenceProgressBase({
                sequence,
                currentIndex,
                videoDurations,
                videoMaxDuration: settings.videoMaxDuration,
            }),
        [sequence, currentIndex, videoDurations, settings.videoMaxDuration]
    );

    const overallProgress = useMemo(
        () => formatOverallProgress(progressBase, progressPct, lang),
        [progressBase, progressPct, lang]
    );

    const buildCurrentSequence = useCallback(
        (overrides?: BuildSequenceOverrides) =>
            buildSequence(
                themesRef.current,
                settingsRef.current,
                new Set(overrides?.hiddenKeys ?? hiddenMediaKeysRef.current),
                overrides?.shuffleSeed ?? shuffleSeedRef.current,
                mediaTimestampsRef.current,
                new Set(overrides?.favoriteKeys ?? favoriteMediaKeysRef.current),
                overrides?.chapterMediaOrders ?? chapterMediaOrdersRef.current,
                langRef.current,
                mediaCoordsRef.current
            ),
        [
            chapterMediaOrdersRef,
            favoriteMediaKeysRef,
            hiddenMediaKeysRef,
            langRef,
            mediaCoordsRef,
            mediaTimestampsRef,
            settingsRef,
            themesRef,
        ]
    );

    const cancelBeatWait = audio.cancelBeatWait;
    const clearSlideTimers = useCallback(() => {
        beatWaitGenRef.current += 1;
        cancelBeatWait();
        if (slideTimerRef.current !== null) {
            window.clearTimeout(slideTimerRef.current);
            slideTimerRef.current = null;
        }
        if (progressTimerRef.current !== null) {
            window.clearInterval(progressTimerRef.current);
            progressTimerRef.current = null;
        }
    }, [cancelBeatWait]);

    const clearSlideTimersRef = useRef(clearSlideTimers);
    clearSlideTimersRef.current = clearSlideTimers;
    useEffect(() => () => clearSlideTimersRef.current(), []);

    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const finishPresentation = useCallback(() => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        setProgressPct(100);
        clearSlideTimers();
        if (settingsRef.current.fadeOutOnEnd) {
            setShowEnded(true);
            showEndedRef.current = true;
            audio.fadeOutToStop(2400);
        } else {
            audio.setPlaybackState(false, false, settingsRef.current.videoAudioMode);
            showToast(getMessages(langRef.current).toasts.showEnded);
        }
    }, [audio, clearSlideTimers, langRef, settingsRef, showToast]);

    // Unified slide timer & progress scheduler (also fixes pause/resume respecting showLoop === false)
    const scheduleSlideAdvance = useCallback(
        (durationMs: number, options?: { resetProgress?: boolean; fullDurationMs?: number }) => {
            const resetProgress = options?.resetProgress ?? true;
            const fullDuration = Math.max(options?.fullDurationMs ?? currentDurationMsRef.current, 100);
            clearSlideTimers();
            currentDurationMsRef.current = options?.fullDurationMs ?? durationMs;
            slideRemainingMsRef.current = durationMs;

            const startProgress = resetProgress
                ? 0
                : Math.max(0, Math.min(100, (1 - durationMs / fullDuration) * 100));
            const baseDuration = Math.max(durationMs, 100);

            if (resetProgress || options?.fullDurationMs !== undefined) {
                setProgressPct(startProgress);
            }

            if (!isPlayingRef.current) return;

            slideStartedAtRef.current = Date.now();

            progressTimerRef.current = window.setInterval(() => {
                if (!isPlayingRef.current) return;
                const elapsed = Date.now() - slideStartedAtRef.current;
                const pct = startProgress + (elapsed / baseDuration) * (100 - startProgress);
                setProgressPct(Math.min(100, pct));
            }, 200);

            slideTimerRef.current = window.setTimeout(() => {
                if (!isPlayingRef.current) return;
                const seq = sequenceRef.current;
                if (!seq.length) return;
                const activeSlide = seq[currentIndexRef.current];
                const rawNextIdx = currentIndexRef.current + 1;
                if (rawNextIdx >= seq.length && !settingsRef.current.showLoop) {
                    finishPresentation();
                    return;
                }

                const performAdvance = () => {
                    if (!isPlayingRef.current) return;
                    const latestSeq = sequenceRef.current;
                    if (!latestSeq.length) return;
                    const latestRawNext = currentIndexRef.current + 1;
                    if (latestRawNext >= latestSeq.length && !settingsRef.current.showLoop) {
                        finishPresentation();
                        return;
                    }
                    const nextIdx = latestRawNext % latestSeq.length;
                    const nextSlide = latestSeq[nextIdx];
                    currentIndexRef.current = nextIdx;
                    setCurrentIndex(nextIdx);
                    setTransitionNonce((n) => n + 1);
                    setProgressPct(0);
                    audio.setActiveTheme?.(
                        nextSlide.type === 'intro' || nextSlide.type === 'outro'
                            ? null
                            : nextSlide.themeId || null
                    );
                    audio.syncVideoTransition(
                        nextSlide.type === 'video',
                        settingsRef.current.videoAudioMode,
                        true
                    );
                    if (nextSlide.type !== 'video') {
                        scheduleSlideAdvance(nextSlide.durationMs, {
                            resetProgress: true,
                            fullDurationMs: nextSlide.durationMs,
                        });
                    } else {
                        clearSlideTimers();
                    }
                };

                if (
                    settingsRef.current.beatSyncEnabled &&
                    activeSlide?.type === 'image' &&
                    !isBlackoutRef.current
                ) {
                    const myGen = beatWaitGenRef.current;
                    void audio.waitForNextBeat(1200).then(() => {
                        if (beatWaitGenRef.current !== myGen) return;
                        performAdvance();
                    });
                } else {
                    performAdvance();
                }
            }, durationMs);
        },
        [audio, clearSlideTimers, finishPresentation, settingsRef]
    );

    const goToSlide = useCallback(
        (index: number, seqOverride?: SequenceSlide[], playingOverride?: boolean) => {
            const seq = seqOverride ?? sequenceRef.current;
            if (!seq.length) return;

            const wrapped = ((index % seq.length) + seq.length) % seq.length;
            const slide = seq[wrapped];
            const playing = playingOverride ?? isPlayingRef.current;

            if (showEndedRef.current) {
                setShowEnded(false);
                showEndedRef.current = false;
            }
            clearSlideTimers();
            currentIndexRef.current = wrapped;
            setCurrentIndex(wrapped);
            setTransitionNonce((n) => n + 1);
            setProgressPct(0);

            audio.setActiveTheme?.(
                slide.type === 'intro' || slide.type === 'outro' ? null : slide.themeId || null
            );
            audio.syncVideoTransition(
                slide.type === 'video',
                settingsRef.current.videoAudioMode,
                playing
            );

            if (slide.type !== 'video') {
                currentDurationMsRef.current = slide.durationMs;
                slideRemainingMsRef.current = slide.durationMs;
                if (playing) {
                    scheduleSlideAdvance(slide.durationMs, {
                        resetProgress: true,
                        fullDurationMs: slide.durationMs,
                    });
                }
            }
        },
        [audio, clearSlideTimers, scheduleSlideAdvance, settingsRef]
    );

    const handleAdvanceSlide = useCallback(() => {
        const seq = sequenceRef.current;
        if (!seq.length) return;
        const rawNextIdx = currentIndexRef.current + 1;
        if (rawNextIdx >= seq.length && !settingsRef.current.showLoop) {
            finishPresentation();
            return;
        }
        goToSlide(rawNextIdx);
    }, [finishPresentation, goToSlide, settingsRef]);

    const handlePrevSlide = useCallback(() => {
        if (isStandbyRef.current) {
            setIsStandby(false);
            isStandbyRef.current = false;
        }
        goToSlide(currentIndexRef.current - 1);
        showControlsTemporarily();
    }, [goToSlide, showControlsTemporarily]);

    const handleNextSlide = useCallback(() => {
        if (isStandbyRef.current) {
            setIsStandby(false);
            isStandbyRef.current = false;
            isPlayingRef.current = true;
            setIsPlaying(true);
            goToSlide(currentIndexRef.current + 1, undefined, true);
            showControlsTemporarily();
            return;
        }
        goToSlide(currentIndexRef.current + 1);
        showControlsTemporarily();
    }, [goToSlide, showControlsTemporarily]);

    const handleJumpToTheme = useCallback(
        (delta: number) => {
            const seq = sequenceRef.current;
            if (!seq.length) return;

            const currentThemeIdx = seq[currentIndexRef.current]?.themeIndex ?? -1;
            const themeStarts: { themeIndex: number; idx: number }[] = [];
            let lastSeen = -2;

            seq.forEach((item, idx) => {
                if (item.themeIndex >= 0 && item.themeIndex !== lastSeen) {
                    themeStarts.push({ themeIndex: item.themeIndex, idx });
                    lastSeen = item.themeIndex;
                }
            });

            if (!themeStarts.length) return;

            let pos = themeStarts.findIndex((t) => t.themeIndex === currentThemeIdx);
            if (pos === -1) pos = delta > 0 ? 0 : themeStarts.length - 1;
            else
                pos =
                    (((pos + delta) % themeStarts.length) + themeStarts.length) %
                    themeStarts.length;

            const targetIdx = themeStarts[pos].idx;
            goToSlide(targetIdx);
            showToast(seq[targetIdx].themeTitle);
            showControlsTemporarily();
        },
        [goToSlide, showControlsTemporarily, showToast]
    );

    const setPlayingState = useCallback(
        (nextPlaying: boolean, feedback = false) => {
            const seq = sequenceRef.current;
            const slide = seq[currentIndexRef.current];
            if (nextPlaying && isStandbyRef.current) {
                setIsStandby(false);
                isStandbyRef.current = false;
            }
            if (nextPlaying && showEndedRef.current) {
                setShowEnded(false);
                showEndedRef.current = false;
            }
            isPlayingRef.current = nextPlaying;
            setIsPlaying(nextPlaying);

            const isVideo = slide?.type === 'video';
            audio.setPlaybackState(nextPlaying, isVideo, settingsRef.current.videoAudioMode);

            if (nextPlaying) {
                if (slide && !isVideo) {
                    const remaining =
                        slideRemainingMsRef.current > 200
                            ? slideRemainingMsRef.current
                            : slide.durationMs;
                    scheduleSlideAdvance(remaining, {
                        resetProgress: false,
                        fullDurationMs: slide.durationMs,
                    });
                }
                if (feedback) showToast(getMessages(langRef.current).toasts.playing);
            } else {
                if (slide && !isVideo) {
                    const elapsed = Date.now() - slideStartedAtRef.current;
                    slideRemainingMsRef.current = Math.max(
                        0,
                        slideRemainingMsRef.current - elapsed
                    );
                    clearSlideTimers();
                }
                if (feedback) showToast(getMessages(langRef.current).toasts.paused);
            }
        },
        [audio, clearSlideTimers, langRef, scheduleSlideAdvance, settingsRef, showToast]
    );

    const toggleBlackout = useCallback(() => {
        if (!isStartedRef.current) return;
        const t = getMessages(langRef.current).toasts;
        if (!isBlackoutRef.current) {
            wasPlayingBeforeBlackoutRef.current = isPlayingRef.current;
            setIsBlackout(true);
            isBlackoutRef.current = true;
            if (isPlayingRef.current) {
                setPlayingState(false, false);
            }
            showToast(t.blackoutOn);
        } else {
            setIsBlackout(false);
            isBlackoutRef.current = false;
            if (wasPlayingBeforeBlackoutRef.current) {
                setPlayingState(true, false);
            }
            showToast(t.blackoutOff);
        }
        showControlsTemporarily();
    }, [langRef, setPlayingState, showControlsTemporarily, showToast]);

    const handleSkipTrack = useCallback(() => {
        const nextName = audio.skipTrack(1);
        if (nextName) {
            showToast(`♪ ${nextName}`);
        }
        showControlsTemporarily();
    }, [audio, showControlsTemporarily, showToast]);

    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }, []);

    const handleReshuffleSlides = useCallback(() => {
        const nextSeed = Date.now() & 0x7fffffff;
        setShuffleSeed(nextSeed);
        shuffleSeedRef.current = nextSeed;
        showToast(getMessages(langRef.current).toasts.slidesReshuffled);
    }, [langRef, showToast]);

    const resetPlaybackState = useCallback(() => {
        clearSlideTimers();
        audio.pauseImmediate();
        setSequence([]);
        sequenceRef.current = [];
        setCurrentIndex(-1);
        currentIndexRef.current = -1;
        setProgressPct(0);
        setIsStarted(false);
        isStartedRef.current = false;
        setIsPlaying(false);
        isPlayingRef.current = false;
        setIsStandby(false);
        isStandbyRef.current = false;
        setShowEnded(false);
        showEndedRef.current = false;
        setIsBlackout(false);
        isBlackoutRef.current = false;
        resetControls();
    }, [audio, clearSlideTimers, resetControls]);

    const rebuildSequencePreservingCurrent = useCallback(
        (nextFavorites: string[], nextOrders: Record<string, string[]>) => {
            const prevSlide =
                currentIndexRef.current >= 0
                    ? sequenceRef.current[currentIndexRef.current] ?? null
                    : null;
            const nextSeq = buildCurrentSequence({
                favoriteKeys: nextFavorites,
                chapterMediaOrders: nextOrders,
            });
            if (!nextSeq.length) return;
            setSequence(nextSeq);
            sequenceRef.current = nextSeq;
            if (isStartedRef.current && currentIndexRef.current >= 0) {
                const preservedIdx = findPreservedSlideIndex(nextSeq, prevSlide);
                currentIndexRef.current = preservedIdx;
                setCurrentIndex(preservedIdx);
                const preservedSlide = nextSeq[preservedIdx];
                if (preservedSlide && preservedSlide.type !== 'video') {
                    currentDurationMsRef.current = preservedSlide.durationMs;
                    slideRemainingMsRef.current = Math.min(
                        preservedSlide.durationMs,
                        slideRemainingMsRef.current || preservedSlide.durationMs
                    );
                }
            }
        },
        [buildCurrentSequence]
    );

    const handleStartOrApply = useCallback(
        (mode: 'start' | 'apply' | 'restart') => {
            const nextSeed =
                mode === 'apply' ? shuffleSeedRef.current : (Date.now() & 0x7fffffff) || 1;
            if (mode !== 'apply') {
                setShuffleSeed(nextSeed);
                shuffleSeedRef.current = nextSeed;
            }

            const newSeq = buildCurrentSequence({ shuffleSeed: nextSeed });
            if (!newSeq.length) return;

            const prevSlide =
                currentIndexRef.current >= 0
                    ? sequenceRef.current[currentIndexRef.current] ?? null
                    : null;

            setSequence(newSeq);
            sequenceRef.current = newSeq;
            setIsStarted(true);
            isStartedRef.current = true;
            onCloseSetup();
            setControlsVisibleSync(true);

            if (mode === 'apply' && prevSlide) {
                audio.preparePlaylist(settingsRef.current.audioShuffle, false);

                const preservedIdx = findPreservedSlideIndex(newSeq, prevSlide);
                const preservedSlide = newSeq[preservedIdx];
                const sameSlide = preservedSlide.slideKey === prevSlide.slideKey;

                currentIndexRef.current = preservedIdx;
                setCurrentIndex(preservedIdx);

                if (sameSlide) {
                    audio.setActiveTheme?.(
                        preservedSlide.type === 'intro' || preservedSlide.type === 'outro'
                            ? null
                            : preservedSlide.themeId || null
                    );
                    audio.syncVideoTransition(
                        preservedSlide.type === 'video',
                        settingsRef.current.videoAudioMode,
                        isPlayingRef.current
                    );

                    if (preservedSlide.type !== 'video') {
                        currentDurationMsRef.current = preservedSlide.durationMs;
                        if (isPlayingRef.current) {
                            const clampedRemaining = Math.min(
                                preservedSlide.durationMs,
                                Math.max(500, slideRemainingMsRef.current)
                            );
                            scheduleSlideAdvance(clampedRemaining, {
                                resetProgress: false,
                                fullDurationMs: preservedSlide.durationMs,
                            });
                        } else {
                            slideRemainingMsRef.current = Math.min(
                                preservedSlide.durationMs,
                                slideRemainingMsRef.current || preservedSlide.durationMs
                            );
                        }
                    } else {
                        clearSlideTimers();
                    }
                } else {
                    goToSlide(preservedIdx, newSeq, isPlayingRef.current);
                }
                showToast(getMessages(langRef.current).toasts.changesApplied);
            } else {
                const enterStandby = settingsRef.current.standbyMode;
                setShowEnded(false);
                showEndedRef.current = false;
                audio.preparePlaylist(settingsRef.current.audioShuffle, true);
                setIsStandby(enterStandby);
                isStandbyRef.current = enterStandby;
                isPlayingRef.current = !enterStandby;
                setIsPlaying(!enterStandby);
                goToSlide(0, newSeq, !enterStandby);
                if (enterStandby) {
                    audio.setPlaybackState(true, false, settingsRef.current.videoAudioMode);
                }
            }

            showControlsTemporarily();
        },
        [
            audio,
            buildCurrentSequence,
            clearSlideTimers,
            goToSlide,
            langRef,
            onCloseSetup,
            scheduleSlideAdvance,
            setControlsVisibleSync,
            settingsRef,
            showControlsTemporarily,
            showToast,
        ]
    );

    const handleTogglePlay = useCallback(() => {
        if (isBlackoutRef.current) {
            toggleBlackout();
        } else if (showEndedRef.current) {
            handleStartOrApply('restart');
        } else {
            setPlayingState(!isPlayingRef.current, true);
            showControlsTemporarily();
        }
    }, [handleStartOrApply, setPlayingState, showControlsTemporarily, toggleBlackout]);

    const hideCurrentSlideWithSequence = useCallback(
        (nextHiddenList: string[], activeName: string) => {
            const idx = currentIndexRef.current;
            const nextSeq = buildCurrentSequence({ hiddenKeys: nextHiddenList });

            if (!nextSeq.length) {
                resetPlaybackState();
                onShowSetup();
                showToast(getMessages(langRef.current).toasts.allMediaHidden);
                return;
            }

            setSequence(nextSeq);
            sequenceRef.current = nextSeq;
            const nextIdx = Math.min(idx, nextSeq.length - 1);
            goToSlide(nextIdx, nextSeq, isPlayingRef.current);
            const msgs = getMessages(langRef.current);
            showToast(
                formatTemplate(msgs.toasts.itemHidden, {
                    name: activeName || msgs.defaults.mediaFallback,
                })
            );
        },
        [buildCurrentSequence, goToSlide, langRef, onShowSetup, resetPlaybackState, showToast]
    );

    return {
        sequence,
        setSequence,
        sequenceRef,
        currentIndex,
        setCurrentIndex,
        currentIndexRef,
        transitionNonce,
        shuffleSeedRef,
        isStarted,
        setIsStarted,
        isStartedRef,
        isPlaying,
        setIsPlaying,
        isPlayingRef,
        isStandby,
        showEnded,
        isBlackout,
        isBlackoutRef,
        controlsVisible: autoHide.controlsVisible,
        cursorHidden: autoHide.cursorHidden,
        setCursorHidden: autoHide.setCursorHidden,
        isFullscreen,
        progressPct,
        setProgressPct,
        hideControlsTimerRef: autoHide.hideControlsTimerRef,
        currentSlide,
        upcomingSlides,
        overallProgress,
        buildCurrentSequence,
        showControlsTemporarily,
        handleToggleControls: autoHide.handleToggleControls,
        handleControlsMenuOpenChange: autoHide.handleControlsMenuOpenChange,
        goToSlide,
        handleAdvanceSlide,
        handlePrevSlide,
        handleNextSlide,
        handleJumpToTheme,
        setPlayingState,
        handleTogglePlay,
        toggleBlackout,
        handleSkipTrack,
        toggleFullscreen,
        handleReshuffleSlides,
        resetPlaybackState,
        rebuildSequencePreservingCurrent,
        handleStartOrApply,
        hideCurrentSlideWithSequence,
    };
}
