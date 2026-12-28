import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lang, formatRemainingTimeForLang, formatTemplate, getMessages } from '@/i18n';
import { PlayerSettings, SequenceSlide, ThemeGroup } from '@/types/player';
import { buildSequence, findPreservedSlideIndex } from '@/utils/mediaLoader';

const AUTO_HIDE_DELAY_MS = 2800;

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
    skipTrack: (delta: number) => string | null;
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
    setupOpenRef: RefObject<boolean>;
    overviewOpenRef: RefObject<boolean>;
    showToast: (msg: string) => void;
    onShowSetup: () => void;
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
    setupOpenRef,
    overviewOpenRef,
    showToast,
    onShowSetup,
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
    const [controlsVisible, setControlsVisible] = useState<boolean>(false);
    const [cursorHidden, setCursorHidden] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [progressPct, setProgressPct] = useState<number>(0);

    const slideTimerRef = useRef<number | null>(null);
    const progressTimerRef = useRef<number | null>(null);
    const slideStartedAtRef = useRef<number>(0);
    const slideRemainingMsRef = useRef<number>(0);
    const currentDurationMsRef = useRef<number>(6000);
    const hideControlsTimerRef = useRef<number | null>(null);
    const wasPlayingBeforeBlackoutRef = useRef<boolean>(false);
    const mobileMenuOpenRef = useRef(false);

    const sequenceRef = useRef(sequence);
    const currentIndexRef = useRef(currentIndex);
    const isPlayingRef = useRef(isPlaying);
    const isStandbyRef = useRef(isStandby);
    const showEndedRef = useRef(showEnded);
    const isStartedRef = useRef(isStarted);
    const isBlackoutRef = useRef(isBlackout);
    const shuffleSeedRef = useRef(shuffleSeed);
    const controlsVisibleRef = useRef(controlsVisible);

    sequenceRef.current = sequence;
    currentIndexRef.current = currentIndex;
    isPlayingRef.current = isPlaying;
    isStandbyRef.current = isStandby;
    showEndedRef.current = showEnded;
    isStartedRef.current = isStarted;
    isBlackoutRef.current = isBlackout;
    shuffleSeedRef.current = shuffleSeed;
    controlsVisibleRef.current = controlsVisible;

    const currentSlide =
        currentIndex >= 0 && currentIndex < sequence.length ? sequence[currentIndex] : null;

    const upcomingSlides = useMemo(() => {
        if (!sequence.length || currentIndex < 0) return [];
        const list: SequenceSlide[] = [];
        for (let step = 1; step <= 3; step += 1) {
            if (sequence.length <= step && step > 1) break;
            const idx = (currentIndex + step) % sequence.length;
            if (idx !== currentIndex) {
                list.push(sequence[idx]);
            }
        }
        return list;
    }, [sequence, currentIndex]);

    const overallProgress = useMemo(() => {
        if (!sequence.length || currentIndex < 0) {
            return { pct: 0, label: '' };
        }
        const getSlideSec = (s: SequenceSlide) => {
            if (s.type === 'video') {
                const known = videoDurations[s.slideKey] ?? s.durationSec;
                const raw = known && Number.isFinite(known) && known > 0 ? known : 15;
                return settings.videoMaxDuration > 0
                    ? Math.min(raw, settings.videoMaxDuration)
                    : raw;
            }
            return s.durationMs / 1000;
        };

        let totalSec = 0;
        let elapsedBefore = 0;
        let mediaCount = 0;
        let currentMediaPos = 0;

        for (let i = 0; i < sequence.length; i++) {
            const s = sequence[i];
            const sec = getSlideSec(s);
            totalSec += sec;
            if (i < currentIndex) elapsedBefore += sec;
            if (s.type === 'image' || s.type === 'video') {
                mediaCount += 1;
                if (i <= currentIndex) currentMediaPos = mediaCount;
            }
        }

        const activeSec = getSlideSec(sequence[currentIndex]);
        const elapsedSec =
            elapsedBefore + activeSec * (Math.max(0, Math.min(100, progressPct)) / 100);
        const remainingSec = Math.max(0, totalSec - elapsedSec);
        const pct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;

        const parts: string[] = [];
        if (mediaCount > 0 && currentMediaPos > 0) {
            parts.push(`${currentMediaPos} / ${mediaCount}`);
        }
        if (remainingSec >= 1) {
            parts.push(formatRemainingTimeForLang(remainingSec, lang));
        }

        return { pct, label: parts.join(' · ') };
    }, [sequence, currentIndex, videoDurations, settings.videoMaxDuration, progressPct, lang]);

    const clearSlideTimers = useCallback(() => {
        if (slideTimerRef.current !== null) {
            window.clearTimeout(slideTimerRef.current);
            slideTimerRef.current = null;
        }
        if (progressTimerRef.current !== null) {
            window.clearInterval(progressTimerRef.current);
            progressTimerRef.current = null;
        }
    }, []);

    // Cleanup timers on unmount
    useEffect(() => {
        return () => {
            clearSlideTimers();
            if (hideControlsTimerRef.current !== null) {
                window.clearTimeout(hideControlsTimerRef.current);
            }
        };
    }, [clearSlideTimers]);

    // Track fullscreen changes
    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const showControlsTemporarily = useCallback(() => {
        if (!isStartedRef.current) return;
        setControlsVisible(true);
        controlsVisibleRef.current = true;
        setCursorHidden(false);
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
            hideControlsTimerRef.current = null;
        }
        if (mobileMenuOpenRef.current) return;
        hideControlsTimerRef.current = window.setTimeout(() => {
            if (!setupOpenRef.current && !overviewOpenRef.current && !mobileMenuOpenRef.current) {
                setControlsVisible(false);
                controlsVisibleRef.current = false;
                setCursorHidden(true);
            }
        }, AUTO_HIDE_DELAY_MS);
    }, [overviewOpenRef, setupOpenRef]);

    const hideControlsImmediately = useCallback(() => {
        if (mobileMenuOpenRef.current) return;
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
            hideControlsTimerRef.current = null;
        }
        setControlsVisible(false);
        controlsVisibleRef.current = false;
        setCursorHidden(true);
    }, []);

    const handleToggleControls = useCallback(() => {
        if (!isStartedRef.current) return;
        if (controlsVisibleRef.current) {
            hideControlsImmediately();
        } else {
            showControlsTemporarily();
        }
    }, [hideControlsImmediately, showControlsTemporarily]);

    const handleControlsMenuOpenChange = useCallback(
        (open: boolean) => {
            mobileMenuOpenRef.current = open;
            if (open) {
                if (hideControlsTimerRef.current !== null) {
                    window.clearTimeout(hideControlsTimerRef.current);
                    hideControlsTimerRef.current = null;
                }
                setControlsVisible(true);
                controlsVisibleRef.current = true;
                setCursorHidden(false);
            } else {
                showControlsTemporarily();
            }
        },
        [showControlsTemporarily]
    );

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

    // Single shared helper for ending a non-looping presentation (DRY)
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

    const scheduleSlideAdvance = useCallback(
        (durationMs: number, resetProgress = true) => {
            clearSlideTimers();
            currentDurationMsRef.current = durationMs;
            slideRemainingMsRef.current = durationMs;

            if (resetProgress) {
                setProgressPct(0);
            }

            if (!isPlayingRef.current) return;

            const baseDuration = Math.max(durationMs, 100);
            slideStartedAtRef.current = Date.now();
            const startProgress = resetProgress
                ? 0
                : Math.max(
                      0,
                      Math.min(
                          100,
                          (1 - durationMs / Math.max(currentDurationMsRef.current, 1)) * 100
                      )
                  );

            progressTimerRef.current = window.setInterval(() => {
                if (!isPlayingRef.current) return;
                const elapsed = Date.now() - slideStartedAtRef.current;
                const pct = startProgress + (elapsed / baseDuration) * (100 - startProgress);
                setProgressPct(Math.min(100, pct));
            }, 100);

            slideTimerRef.current = window.setTimeout(() => {
                if (!isPlayingRef.current) return;
                const seq = sequenceRef.current;
                if (!seq.length) return;
                const rawNextIdx = currentIndexRef.current + 1;
                if (rawNextIdx >= seq.length && !settingsRef.current.showLoop) {
                    finishPresentation();
                    return;
                }
                const nextIdx = rawNextIdx % seq.length;
                const nextSlide = seq[nextIdx];
                currentIndexRef.current = nextIdx;
                setCurrentIndex(nextIdx);
                setTransitionNonce((n) => n + 1);
                setProgressPct(0);
                audio.syncVideoTransition(
                    nextSlide.type === 'video',
                    settingsRef.current.videoAudioMode,
                    true
                );
                if (nextSlide.type !== 'video') {
                    currentDurationMsRef.current = nextSlide.durationMs;
                    scheduleSlideAdvance(nextSlide.durationMs, true);
                } else {
                    clearSlideTimers();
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

            audio.syncVideoTransition(
                slide.type === 'video',
                settingsRef.current.videoAudioMode,
                playing
            );

            if (slide.type !== 'video') {
                currentDurationMsRef.current = slide.durationMs;
                slideRemainingMsRef.current = slide.durationMs;
                if (playing) {
                    scheduleSlideAdvance(slide.durationMs, true);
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
            else pos = (((pos + delta) % themeStarts.length) + themeStarts.length) % themeStarts.length;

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
                    const fullDur = Math.max(slide.durationMs, 1);
                    const alreadyElapsed = Math.max(0, fullDur - remaining);
                    currentDurationMsRef.current = fullDur;
                    clearSlideTimers();
                    slideStartedAtRef.current = Date.now();
                    slideRemainingMsRef.current = remaining;
                    setProgressPct(Math.min(100, (alreadyElapsed / fullDur) * 100));

                    progressTimerRef.current = window.setInterval(() => {
                        if (!isPlayingRef.current) return;
                        const elapsed = Date.now() - slideStartedAtRef.current + alreadyElapsed;
                        setProgressPct(Math.min(100, (elapsed / fullDur) * 100));
                    }, 100);

                    slideTimerRef.current = window.setTimeout(() => {
                        if (!isPlayingRef.current) return;
                        goToSlide(currentIndexRef.current + 1);
                    }, remaining);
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
        [audio, clearSlideTimers, goToSlide, langRef, settingsRef, showToast]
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
        setControlsVisible(false);
        controlsVisibleRef.current = false;
    }, [audio, clearSlideTimers]);

    const rebuildSequencePreservingCurrent = useCallback(
        (nextFavorites: string[], nextOrders: Record<string, string[]>) => {
            const prevSlide =
                currentIndexRef.current >= 0
                    ? sequenceRef.current[currentIndexRef.current] ?? null
                    : null;
            const nextSeq = buildSequence(
                themesRef.current,
                settingsRef.current,
                new Set(hiddenMediaKeysRef.current),
                shuffleSeedRef.current,
                mediaTimestampsRef.current,
                new Set(nextFavorites),
                nextOrders,
                langRef.current
            );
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
        [chapterMediaOrdersRef, hiddenMediaKeysRef, langRef, mediaTimestampsRef, settingsRef, themesRef]
    );

    const handleStartOrApply = useCallback(
        (mode: 'start' | 'apply' | 'restart') => {
            const nextSeed =
                mode === 'apply' ? shuffleSeedRef.current : (Date.now() & 0x7fffffff) || 1;
            if (mode !== 'apply') {
                setShuffleSeed(nextSeed);
                shuffleSeedRef.current = nextSeed;
            }

            const newSeq = buildSequence(
                themesRef.current,
                settingsRef.current,
                new Set(hiddenMediaKeysRef.current),
                nextSeed,
                mediaTimestampsRef.current,
                new Set(favoriteMediaKeysRef.current),
                chapterMediaOrdersRef.current,
                langRef.current
            );
            if (!newSeq.length) return;

            const prevSlide =
                currentIndexRef.current >= 0
                    ? sequenceRef.current[currentIndexRef.current] ?? null
                    : null;

            setSequence(newSeq);
            sequenceRef.current = newSeq;
            setupOpenRef.current = false;
            setIsStarted(true);
            isStartedRef.current = true;
            setControlsVisible(true);
            controlsVisibleRef.current = true;

            if (mode === 'apply' && prevSlide) {
                audio.preparePlaylist(settingsRef.current.audioShuffle, false);

                const preservedIdx = findPreservedSlideIndex(newSeq, prevSlide);
                const preservedSlide = newSeq[preservedIdx];
                const sameSlide = preservedSlide.slideKey === prevSlide.slideKey;

                currentIndexRef.current = preservedIdx;
                setCurrentIndex(preservedIdx);

                if (sameSlide) {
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
                            scheduleSlideAdvance(clampedRemaining, false);
                        } else {
                            slideRemainingMsRef.current = Math.min(
                                preservedSlide.durationMs,
                                slideRemainingMsRef.current || preservedSlide.durationMs
                            );
                        }
                    } else {
                        clearSlideTimers();
                    }
                    showToast(getMessages(langRef.current).toasts.changesApplied);
                } else {
                    goToSlide(preservedIdx, newSeq, isPlayingRef.current);
                    showToast(getMessages(langRef.current).toasts.changesApplied);
                }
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
            chapterMediaOrdersRef,
            clearSlideTimers,
            favoriteMediaKeysRef,
            goToSlide,
            hiddenMediaKeysRef,
            langRef,
            mediaTimestampsRef,
            scheduleSlideAdvance,
            settingsRef,
            setupOpenRef,
            showControlsTemporarily,
            showToast,
            themesRef,
        ]
    );

    const hideCurrentSlideWithSequence = useCallback(
        (nextHiddenList: string[], activeName: string) => {
            const idx = currentIndexRef.current;
            const nextSeq = buildSequence(
                themesRef.current,
                settingsRef.current,
                new Set(nextHiddenList),
                shuffleSeedRef.current,
                mediaTimestampsRef.current,
                new Set(favoriteMediaKeysRef.current),
                chapterMediaOrdersRef.current,
                langRef.current
            );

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
            showToast(formatTemplate(msgs.toasts.itemHidden, { name: activeName || msgs.defaults.mediaFallback }));
        },
        [
            chapterMediaOrdersRef,
            favoriteMediaKeysRef,
            goToSlide,
            langRef,
            mediaTimestampsRef,
            onShowSetup,
            resetPlaybackState,
            settingsRef,
            showToast,
            themesRef,
        ]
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
        controlsVisible,
        cursorHidden,
        setCursorHidden,
        isFullscreen,
        progressPct,
        setProgressPct,
        hideControlsTimerRef,
        currentSlide,
        upcomingSlides,
        overallProgress,
        showControlsTemporarily,
        handleToggleControls,
        handleControlsMenuOpenChange,
        goToSlide,
        handleAdvanceSlide,
        handlePrevSlide,
        handleNextSlide,
        handleJumpToTheme,
        setPlayingState,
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
