/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlBar } from './components/ControlBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewOverlay } from './components/OverviewOverlay';
import { SetupDialog, SetupTab } from './components/SetupDialog';
import { Stage } from './components/Stage';
import { useAudioEngine } from './hooks/useAudioEngine';
import {
    AudioTrack,
    DEFAULT_TITLE_STYLE_COLORS,
    FOLDER_CONFIG_FILENAME,
    MediaDesignPreset,
    MediaRotation,
    PlayerSettings,
    PresentationPreset,
    SequenceSlide,
    ThemeGroup,
    TitleDesignPreset,
} from './types/player';
import {
    applyMediaPresetToSettings,
    applyTitlePresetToSettings,
    getActiveTitleColors,
} from './utils/designPresets';
import { readExifInfoFromFile } from './utils/exifDate';
import {
    StoredFolderHandle,
    loadLastDirectoryHandle,
    saveLastDirectoryHandle,
} from './utils/folderHandleStore';
import {
    FileSystemDirectoryHandleLike,
    ParsedMediaLibrary,
    applyThemeOverrides,
    buildSequence,
    cleanFolderTitle,
    estimateTotalDurationSec,
    extractThemeOverrides,
    findPreservedSlideIndex,
    formatRemainingTime,
    isDirectoryPickerSupported,
    openFolderWithPicker,
    parseDataTransfer,
    parseFileList,
    probeVideoDuration,
    readFolderFromHandle,
    writeConfigToDirectory,
    writeConfigToDirectorySilent,
} from './utils/mediaLoader';
import {
    buildFolderConfigJson,
    exportFolderConfigToJson,
    exportPresetToJson,
    importPresetFromFile,
    loadPresets,
    loadSettings,
    parseFolderConfigFile,
    savePresets,
    saveSettings,
} from './utils/storage';

const AUTO_HIDE_DELAY_MS = 2800;

export default function App() {
    const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
    const [presets, setPresets] = useState<PresentationPreset[]>(() => loadPresets());
    const [rootFolderName, setRootFolderName] = useState<string>('');
    const [folderConfigStatus, setFolderConfigStatus] = useState<'loaded' | 'saved' | 'error' | null>(null);
    const [hasWritableFolder, setHasWritableFolder] = useState<boolean>(false);
    const [lastSavedFolder, setLastSavedFolder] = useState<StoredFolderHandle | null>(null);
    const supportsDirectoryPicker = useMemo(() => isDirectoryPickerSupported(), []);
    const [themes, setThemes] = useState<ThemeGroup[]>([]);
    const [hiddenMediaKeys, setHiddenMediaKeys] = useState<string[]>([]);
    const [mediaRotations, setMediaRotations] = useState<Record<string, MediaRotation>>({});
    const [shuffleSeed, setShuffleSeed] = useState<number>(1);
    const [audioFiles, setAudioFiles] = useState<AudioTrack[]>([]);

    const [sequence, setSequence] = useState<SequenceSlide[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(-1);
    const [transitionNonce, setTransitionNonce] = useState<number>(0);

    const [isStarted, setIsStarted] = useState<boolean>(false);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isStandby, setIsStandby] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isBlackout, setIsBlackout] = useState<boolean>(false);
    const [overviewOpen, setOverviewOpen] = useState<boolean>(false);
    const [setupOpen, setSetupOpen] = useState<boolean>(true);
    const [activeSetupTab, setActiveSetupTab] = useState<SetupTab>('media');
    const [controlsVisible, setControlsVisible] = useState<boolean>(false);
    const [cursorHidden, setCursorHidden] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [progressPct, setProgressPct] = useState<number>(0);
    const [toastMsg, setToastMsg] = useState<string>('');
    const [toastVisible, setToastVisible] = useState<boolean>(false);
    const [videoDurations, setVideoDurations] = useState<Record<string, number>>({});
    const [mediaDates, setMediaDates] = useState<Record<string, string>>({});
    const mediaTimestampsRef = useRef<Record<string, number>>({});

    const blobUrlsRef = useRef<string[]>([]);
    const directoryHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
    const skipNextAutoSaveRef = useRef<boolean>(true);
    const autoSaveTimerRef = useRef<number | null>(null);
    const probeRunIdRef = useRef<number>(0);
    const slideTimerRef = useRef<number | null>(null);
    const progressTimerRef = useRef<number | null>(null);
    const slideStartedAtRef = useRef<number>(0);
    const slideRemainingMsRef = useRef<number>(0);
    const currentDurationMsRef = useRef<number>(6000);
    const hideControlsTimerRef = useRef<number | null>(null);
    const toastTimerRef = useRef<number | null>(null);
    const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
    const wasPlayingBeforeBlackoutRef = useRef<boolean>(false);
    const wasPlayingBeforeOverviewRef = useRef<boolean>(false);

    const audio = useAudioEngine({ settings, isMuted });

    const hiddenKeySet = useMemo(() => new Set(hiddenMediaKeys), [hiddenMediaKeys]);

    // Mirror state for stable callbacks & keyboard handler
    const sequenceRef = useRef(sequence);
    const currentIndexRef = useRef(currentIndex);
    const isPlayingRef = useRef(isPlaying);
    const isStandbyRef = useRef(isStandby);
    const isStartedRef = useRef(isStarted);
    const setupOpenRef = useRef(setupOpen);
    const overviewOpenRef = useRef(overviewOpen);
    const isBlackoutRef = useRef(isBlackout);
    const settingsRef = useRef(settings);
    const hiddenMediaKeysRef = useRef(hiddenMediaKeys);
    const shuffleSeedRef = useRef(shuffleSeed);
    const controlsVisibleRef = useRef(controlsVisible);
    const mobileMenuOpenRef = useRef(false);

    sequenceRef.current = sequence;
    currentIndexRef.current = currentIndex;
    isPlayingRef.current = isPlaying;
    isStandbyRef.current = isStandby;
    isStartedRef.current = isStarted;
    setupOpenRef.current = setupOpen;
    overviewOpenRef.current = overviewOpen;
    isBlackoutRef.current = isBlackout;
    settingsRef.current = settings;
    hiddenMediaKeysRef.current = hiddenMediaKeys;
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

    const estimatedDurationSec = useMemo(
        () => estimateTotalDurationSec(themes, settings, videoDurations, hiddenKeySet),
        [themes, settings, videoDurations, hiddenKeySet]
    );

    const overallProgress = useMemo(() => {
        if (!sequence.length || currentIndex < 0) {
            return { pct: 0, label: '' };
        }
        const getSlideSec = (s: SequenceSlide) => {
            if (s.type === 'video') {
                const known = videoDurations[s.slideKey] ?? s.durationSec;
                const raw = known && Number.isFinite(known) && known > 0 ? known : 15;
                return settings.videoMaxDuration > 0 ? Math.min(raw, settings.videoMaxDuration) : raw;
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
        const elapsedSec = elapsedBefore + activeSec * (Math.max(0, Math.min(100, progressPct)) / 100);
        const remainingSec = Math.max(0, totalSec - elapsedSec);
        const pct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;

        const parts: string[] = [];
        if (mediaCount > 0 && currentMediaPos > 0) {
            parts.push(`${currentMediaPos} / ${mediaCount}`);
        }
        if (remainingSec >= 1) {
            parts.push(formatRemainingTime(remainingSec));
        }

        return { pct, label: parts.join(' · ') };
    }, [sequence, currentIndex, videoDurations, settings.videoMaxDuration, progressPct]);

    // Load last saved directory handle (Chrome/Edge) on mount
    useEffect(() => {
        if (!supportsDirectoryPicker) return;
        let cancelled = false;
        loadLastDirectoryHandle().then((stored) => {
            if (!cancelled && stored) {
                setLastSavedFolder(stored);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [supportsDirectoryPicker]);

    // Auto-save snapshow.json when direct write access is active and autoSaveFolderConfig is enabled
    useEffect(() => {
        if (!hasWritableFolder || !settings.autoSaveFolderConfig || !directoryHandleRef.current) {
            return;
        }
        if (skipNextAutoSaveRef.current) {
            skipNextAutoSaveRef.current = false;
            return;
        }
        if (autoSaveTimerRef.current !== null) {
            window.clearTimeout(autoSaveTimerRef.current);
        }
        autoSaveTimerRef.current = window.setTimeout(() => {
            const handle = directoryHandleRef.current;
            if (!handle) return;
            const overrides = themes.length > 0 ? extractThemeOverrides(themes) : undefined;
            const hiddenList = hiddenMediaKeys.length > 0 ? hiddenMediaKeys : undefined;
            const json = buildFolderConfigJson(
                settings,
                overrides,
                rootFolderName || 'Ordner-Konfiguration',
                hiddenList,
                mediaRotations
            );
            writeConfigToDirectorySilent(handle, FOLDER_CONFIG_FILENAME, json)
                .then((ok) => {
                    if (ok) setFolderConfigStatus('saved');
                })
                .catch(() => {});
        }, 900);

        return () => {
            if (autoSaveTimerRef.current !== null) {
                window.clearTimeout(autoSaveTimerRef.current);
            }
        };
    }, [settings, themes, hiddenMediaKeys, mediaRotations, hasWritableFolder, rootFolderName]);

    // Screen Wake Lock: keep laptop/PC awake during active presentation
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
            if (!isStarted || setupOpen || !settings.wakeLockEnabled || document.visibilityState !== 'visible') {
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
    }, [isStarted, setupOpen, settings.wakeLockEnabled]);

    // Keep CSS timing variables synced
    useEffect(() => {
        document.documentElement.style.setProperty(
            '--transition-duration',
            `${settings.transDuration}s`
        );
        document.documentElement.style.setProperty(
            '--slide-duration',
            `${settings.slideDuration + 0.5}s`
        );
    }, [settings.transDuration, settings.slideDuration]);

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        setToastVisible(true);
        if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
            setToastVisible(false);
        }, 1700);
    }, []);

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

    const revokeAllBlobs = useCallback(() => {
        blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        blobUrlsRef.current = [];
    }, []);

    // Cleanup blobs & timers on unmount / page unload
    useEffect(() => {
        const handleBeforeUnload = () => revokeAllBlobs();
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            clearSlideTimers();
            if (hideControlsTimerRef.current !== null) {
                window.clearTimeout(hideControlsTimerRef.current);
            }
            if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
            }
            revokeAllBlobs();
        };
    }, [clearSlideTimers, revokeAllBlobs]);

    // Track fullscreen changes
    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    // Prevent browser from opening accidentally dropped media files outside the dropzone
    useEffect(() => {
        const preventNav = (e: DragEvent) => {
            if (e.dataTransfer?.types.includes('Files')) {
                e.preventDefault();
            }
        };
        window.addEventListener('dragover', preventNav);
        window.addEventListener('drop', preventNav);
        return () => {
            window.removeEventListener('dragover', preventNav);
            window.removeEventListener('drop', preventNav);
        };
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
    }, []);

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
            if (controlsVisibleRef.current && target?.closest('footer[aria-label="Wiedergabesteuerung"]')) {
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
                : Math.max(0, Math.min(100, (1 - durationMs / Math.max(currentDurationMsRef.current, 1)) * 100));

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
                    isPlayingRef.current = false;
                    setIsPlaying(false);
                    setProgressPct(100);
                    clearSlideTimers();
                    audio.setPlaybackState(false, false, settingsRef.current.videoAudioMode);
                    showToast('Ende der Präsentation');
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
        [audio, clearSlideTimers, showToast]
    );

    const goToSlide = useCallback(
        (index: number, seqOverride?: SequenceSlide[], playingOverride?: boolean) => {
            const seq = seqOverride ?? sequenceRef.current;
            if (!seq.length) return;

            const wrapped = ((index % seq.length) + seq.length) % seq.length;
            const slide = seq[wrapped];
            const playing = playingOverride ?? isPlayingRef.current;

            clearSlideTimers();
            currentIndexRef.current = wrapped;
            setCurrentIndex(wrapped);
            setTransitionNonce((n) => n + 1);
            setProgressPct(0);

            audio.syncVideoTransition(slide.type === 'video', settingsRef.current.videoAudioMode, playing);

            if (slide.type !== 'video') {
                currentDurationMsRef.current = slide.durationMs;
                slideRemainingMsRef.current = slide.durationMs;
                if (playing) {
                    scheduleSlideAdvance(slide.durationMs, true);
                }
            }
        },
        [audio, clearSlideTimers, scheduleSlideAdvance]
    );

    const handleAdvanceSlide = useCallback(() => {
        const seq = sequenceRef.current;
        if (!seq.length) return;
        const rawNextIdx = currentIndexRef.current + 1;
        if (rawNextIdx >= seq.length && !settingsRef.current.showLoop) {
            isPlayingRef.current = false;
            setIsPlaying(false);
            setProgressPct(100);
            clearSlideTimers();
            audio.setPlaybackState(false, false, settingsRef.current.videoAudioMode);
            showToast('Ende der Präsentation');
            return;
        }
        goToSlide(rawNextIdx);
    }, [audio, clearSlideTimers, goToSlide, showToast]);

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
            else pos = ((pos + delta) % themeStarts.length + themeStarts.length) % themeStarts.length;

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
            isPlayingRef.current = nextPlaying;
            setIsPlaying(nextPlaying);

            const isVideo = slide?.type === 'video';
            audio.setPlaybackState(nextPlaying, isVideo, settingsRef.current.videoAudioMode);

            if (nextPlaying) {
                if (slide && !isVideo) {
                    const remaining =
                        slideRemainingMsRef.current > 200 ? slideRemainingMsRef.current : slide.durationMs;
                    // Preserve elapsed visual progress proportionally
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
                if (feedback) showToast('Wiedergabe');
            } else {
                if (slide && !isVideo) {
                    const elapsed = Date.now() - slideStartedAtRef.current;
                    slideRemainingMsRef.current = Math.max(0, slideRemainingMsRef.current - elapsed);
                    clearSlideTimers();
                }
                if (feedback) showToast('Pause');
            }
        },
        [audio, clearSlideTimers, goToSlide, showToast]
    );

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            showToast(next ? 'Ton aus' : 'Ton an');
            return next;
        });
        showControlsTemporarily();
    }, [showControlsTemporarily, showToast]);

    const toggleBlackout = useCallback(() => {
        if (!isStartedRef.current) return;
        if (!isBlackoutRef.current) {
            wasPlayingBeforeBlackoutRef.current = isPlayingRef.current;
            setIsBlackout(true);
            isBlackoutRef.current = true;
            if (isPlayingRef.current) {
                setPlayingState(false, false);
            }
            showToast('Blackout (B zum Beenden)');
        } else {
            setIsBlackout(false);
            isBlackoutRef.current = false;
            if (wasPlayingBeforeBlackoutRef.current) {
                setPlayingState(true, false);
            }
            showToast('Bild wieder aktiv');
        }
        showControlsTemporarily();
    }, [setPlayingState, showControlsTemporarily, showToast]);

    const openOverview = useCallback(() => {
        if (!isStartedRef.current || setupOpenRef.current) return;
        wasPlayingBeforeOverviewRef.current = isPlayingRef.current;
        setOverviewOpen(true);
        overviewOpenRef.current = true;
        setCursorHidden(false);
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
        }
        if (isPlayingRef.current) {
            setPlayingState(false, false);
        }
    }, [setPlayingState]);

    const closeOverview = useCallback(
        (resume = true) => {
            if (!overviewOpenRef.current) return;
            setOverviewOpen(false);
            overviewOpenRef.current = false;
            if (resume && wasPlayingBeforeOverviewRef.current && !isBlackoutRef.current) {
                setPlayingState(true, false);
            }
            showControlsTemporarily();
        },
        [setPlayingState, showControlsTemporarily]
    );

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

    const openSetup = useCallback(() => {
        if (overviewOpenRef.current) {
            setOverviewOpen(false);
            overviewOpenRef.current = false;
        }
        setSetupOpen(true);
        setCursorHidden(false);
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
        }
    }, []);

    const closeSetup = useCallback(() => {
        if (!isStartedRef.current) return;
        setSetupOpen(false);
        showControlsTemporarily();
    }, [showControlsTemporarily]);

    const updateSettings = useCallback((patch: Partial<PlayerSettings>) => {
        setSettings((prev) => {
            const next = { ...prev, ...patch };
            settingsRef.current = next;
            saveSettings(next);
            return next;
        });
    }, []);

    const handleSelectTitlePreset = useCallback(
        (preset: TitleDesignPreset) => {
            setSettings((prev) => {
                const next = applyTitlePresetToSettings(prev, preset);
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
            showToast(`Titel-Design: ${preset.name}`);
        },
        [showToast]
    );

    const handleUpdateActiveTitleColors = useCallback(
        (patch: { accentColor?: string; textColor?: string }) => {
            setSettings((prev) => {
                const style = prev.titleStyle;
                const current = getActiveTitleColors(prev);
                const next: PlayerSettings = {
                    ...prev,
                    titleStyleColors: {
                        ...prev.titleStyleColors,
                        [style]: {
                            accentColor: patch.accentColor ?? current.accentColor,
                            textColor: patch.textColor ?? current.textColor,
                        },
                    },
                };
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
        },
        []
    );

    const handleResetActiveTitleColors = useCallback(() => {
        setSettings((prev) => {
            const style = prev.titleStyle;
            const next: PlayerSettings = {
                ...prev,
                titleStyleColors: {
                    ...prev.titleStyleColors,
                    [style]: { ...DEFAULT_TITLE_STYLE_COLORS[style] },
                },
            };
            settingsRef.current = next;
            saveSettings(next);
            return next;
        });
        showToast('Stil-Farben zurückgesetzt');
    }, [showToast]);

    const handleSelectMediaPreset = useCallback(
        (preset: MediaDesignPreset) => {
            setSettings((prev) => {
                const next = applyMediaPresetToSettings(prev, preset);
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
            showToast(`Medien-Design: ${preset.name}`);
        },
        [showToast]
    );

    const applyParsedLibrary = useCallback(
        (parsed: ParsedMediaLibrary) => {
            clearSlideTimers();
            audio.pauseImmediate();
            revokeAllBlobs();

            skipNextAutoSaveRef.current = true;
            blobUrlsRef.current = parsed.blobUrls;
            setRootFolderName(parsed.rootFolderName);
            setFolderConfigStatus(null);
            setThemes(parsed.themes);
            setHiddenMediaKeys([]);
            setMediaRotations({});
            setAudioFiles(parsed.audioFiles);
            setVideoDurations({});
            setMediaDates({});
            mediaTimestampsRef.current = {};
            audio.setTracks(parsed.audioFiles);

            setSequence([]);
            setCurrentIndex(-1);
            setProgressPct(0);
            setIsStarted(false);
            setIsPlaying(false);
            setIsStandby(false);
            isStandbyRef.current = false;
            setIsBlackout(false);
            setOverviewOpen(false);
            setControlsVisible(false);

            const runId = probeRunIdRef.current + 1;
            probeRunIdRef.current = runId;

            const totalMedia = parsed.themes.reduce((sum, t) => sum + t.items.length, 0);

            const folderTitle =
                parsed.rootFolderName && parsed.rootFolderName !== 'Ausgewählte Dateien'
                    ? cleanFolderTitle(parsed.rootFolderName, settingsRef.current.stripPrefix)
                    : '';

            if (folderTitle) {
                const nextSettings = { ...settingsRef.current, introTitle: folderTitle };
                settingsRef.current = nextSettings;
                setSettings(nextSettings);
                saveSettings(nextSettings);
            }

            if (parsed.configFile) {
                parseFolderConfigFile(parsed.configFile)
                    .then((config) => {
                        if (probeRunIdRef.current !== runId) return;
                        skipNextAutoSaveRef.current = true;
                        const nextSettings = { ...settingsRef.current, ...config.settings };
                        if (
                            folderTitle &&
                            config.settings.stripPrefix !== undefined &&
                            config.settings.introTitle === undefined
                        ) {
                            nextSettings.introTitle = cleanFolderTitle(
                                parsed.rootFolderName,
                                nextSettings.stripPrefix
                            );
                        }
                        settingsRef.current = nextSettings;
                        setSettings(nextSettings);
                        saveSettings(nextSettings);

                        if (config.hiddenMediaKeys) {
                            setHiddenMediaKeys(config.hiddenMediaKeys);
                        }
                        if (config.mediaRotations) {
                            setMediaRotations(config.mediaRotations);
                        }

                        setThemes((prev) => {
                            let updated = prev;
                            if (config.settings.stripPrefix !== undefined) {
                                updated = updated.map((theme) => ({
                                    ...theme,
                                    customTitle: cleanFolderTitle(
                                        theme.rawName,
                                        nextSettings.stripPrefix
                                    ),
                                }));
                            }
                            if (config.themeOverrides) {
                                updated = applyThemeOverrides(updated, config.themeOverrides);
                            }
                            return updated;
                        });

                        setFolderConfigStatus('loaded');
                        showToast(
                            totalMedia > 0
                                ? `Ordner „${parsed.rootFolderName}“ + snapshow.json geladen`
                                : 'snapshow.json geladen (keine Medien gefunden)'
                        );
                    })
                    .catch(() => {
                        if (probeRunIdRef.current !== runId) return;
                        setFolderConfigStatus('error');
                        showToast('snapshow.json konnte nicht gelesen werden');
                    });
            } else if (totalMedia === 0) {
                showToast('Keine unterstützten Bilder oder Videos gefunden');
            } else {
                showToast(`Ordner „${parsed.rootFolderName}“ geladen`);
            }

            // Asynchronously probe video durations for accurate runtime estimates
            const videoItems = parsed.themes.flatMap((t) =>
                t.items.filter((i) => i.type === 'video')
            );
            if (videoItems.length > 0) {
                (async () => {
                    for (const item of videoItems) {
                        if (probeRunIdRef.current !== runId) return;
                        const dur = await probeVideoDuration(item.url);
                        if (probeRunIdRef.current !== runId) return;
                        if (dur !== null) {
                            setVideoDurations((prev) => ({ ...prev, [item.key]: dur }));
                        }
                    }
                })();
            }

            // Asynchronously read JPEG EXIF capture dates & timestamps from lightweight 64 KB slices
            const imageItems = parsed.themes.flatMap((t) =>
                t.items.filter((i) => i.type === 'image' && i.file)
            );
            if (imageItems.length > 0) {
                (async () => {
                    const batch: Record<string, string> = {};
                    let count = 0;
                    for (const item of imageItems) {
                        if (probeRunIdRef.current !== runId) return;
                        if (!item.file) continue;
                        const info = await readExifInfoFromFile(item.file);
                        if (probeRunIdRef.current !== runId) return;
                        if (info) {
                            batch[item.key] = info.dateStr;
                            mediaTimestampsRef.current[item.key] = info.timestampMs;
                            count += 1;
                            if (count % 12 === 0) {
                                const snapshot = { ...batch };
                                setMediaDates((prev) => ({ ...prev, ...snapshot }));
                            }
                        }
                    }
                    if (Object.keys(batch).length > 0 && probeRunIdRef.current === runId) {
                        setMediaDates((prev) => ({ ...prev, ...batch }));
                    }
                })();
            }
        },
        [audio, clearSlideTimers, revokeAllBlobs, showToast]
    );

    const handleFolderFilesSelected = useCallback(
        (files: FileList) => {
            directoryHandleRef.current = null;
            setHasWritableFolder(false);
            const parsed = parseFileList(files, settingsRef.current.stripPrefix);
            applyParsedLibrary(parsed);
        },
        [applyParsedLibrary]
    );

    const handleOpenWritableFolder = useCallback(async () => {
        try {
            const result = await openFolderWithPicker(settingsRef.current.stripPrefix);
            if (!result) return;
            directoryHandleRef.current = result.directoryHandle;
            setHasWritableFolder(true);
            saveLastDirectoryHandle(result.directoryHandle, result.directoryHandle.name);
            setLastSavedFolder({
                name: result.directoryHandle.name,
                handle: result.directoryHandle,
                savedAt: new Date().toISOString(),
            });
            applyParsedLibrary(result.library);
        } catch (err) {
            if (err instanceof DOMException && err.name === 'SecurityError') {
                showToast('Direktzugriff hier blockiert – nutze „Ordner wählen“ oder die installierte App');
            } else {
                showToast('Ordner konnte nicht mit Schreibzugriff geöffnet werden');
            }
        }
    }, [applyParsedLibrary, showToast]);

    const handleReopenLastFolder = useCallback(async () => {
        if (!lastSavedFolder) return;
        try {
            const library = await readFolderFromHandle(
                lastSavedFolder.handle,
                settingsRef.current.stripPrefix
            );
            directoryHandleRef.current = lastSavedFolder.handle;
            const writable = lastSavedFolder.handle.queryPermission
                ? (await lastSavedFolder.handle.queryPermission({ mode: 'readwrite' })) === 'granted'
                : true;
            setHasWritableFolder(writable);
            applyParsedLibrary(library);
        } catch {
            showToast('Ordner konnte nicht erneut geöffnet werden – bitte neu wählen');
        }
    }, [applyParsedLibrary, lastSavedFolder, showToast]);

    const handleFolderDropped = useCallback(
        async (dataTransfer: DataTransfer) => {
            // Capture File System Access handle synchronously before any await (Chrome/Edge)
            let handlePromise: Promise<FileSystemDirectoryHandleLike | null> | null = null;
            const firstItem =
                dataTransfer.items?.length === 1
                    ? (dataTransfer.items[0] as
                          | (DataTransferItem & {
                                getAsFileSystemHandle?: () => Promise<{ kind: string } | null>;
                            })
                          | undefined)
                    : undefined;
            if (firstItem && typeof firstItem.getAsFileSystemHandle === 'function') {
                handlePromise = firstItem
                    .getAsFileSystemHandle()
                    .then((h) => (h && h.kind === 'directory' ? (h as FileSystemDirectoryHandleLike) : null))
                    .catch(() => null);
            }

            const parsed = await parseDataTransfer(dataTransfer, settingsRef.current.stripPrefix);
            const droppedHandle = handlePromise ? await handlePromise : null;
            directoryHandleRef.current = droppedHandle;
            setHasWritableFolder(!!droppedHandle);
            if (droppedHandle) {
                saveLastDirectoryHandle(droppedHandle, droppedHandle.name);
                setLastSavedFolder({
                    name: droppedHandle.name,
                    handle: droppedHandle,
                    savedAt: new Date().toISOString(),
                });
            }
            applyParsedLibrary(parsed);
        },
        [applyParsedLibrary]
    );

    const handleToggleStripPrefix = useCallback((checked: boolean) => {
        setSettings((prev) => {
            const next = { ...prev, stripPrefix: checked };
            saveSettings(next);
            return next;
        });
        setThemes((prev) =>
            prev.map((theme) => ({
                ...theme,
                customTitle: cleanFolderTitle(theme.rawName, checked),
            }))
        );
    }, []);

    const handleToggleThemeEnabled = useCallback((id: string, enabled: boolean) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, enabled } : t)));
    }, []);

    const handleRenameTheme = useCallback((id: string, customTitle: string) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, customTitle } : t)));
    }, []);

    const handleMoveTheme = useCallback((fromIndex: number, toIndex: number) => {
        setThemes((prev) => {
            if (
                fromIndex === toIndex ||
                fromIndex < 0 ||
                toIndex < 0 ||
                fromIndex >= prev.length ||
                toIndex >= prev.length
            ) {
                return prev;
            }
            const next = [...prev];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    }, []);

    const handleHideCurrentSlide = useCallback(() => {
        const seq = sequenceRef.current;
        const idx = currentIndexRef.current;
        const active = seq[idx];
        if (!active || (active.type !== 'image' && active.type !== 'video')) return;

        const nextHiddenList = Array.from(new Set([...hiddenMediaKeysRef.current, active.slideKey]));
        hiddenMediaKeysRef.current = nextHiddenList;
        setHiddenMediaKeys(nextHiddenList);

        const nextSeq = buildSequence(
            themes,
            settingsRef.current,
            new Set(nextHiddenList),
            shuffleSeedRef.current,
            mediaTimestampsRef.current
        );

        if (!nextSeq.length) {
            clearSlideTimers();
            audio.pauseImmediate();
            setSequence([]);
            setCurrentIndex(-1);
            setIsStarted(false);
            setIsPlaying(false);
            setSetupOpen(true);
            showToast('Alle Medien ausgeblendet');
            return;
        }

        setSequence(nextSeq);
        sequenceRef.current = nextSeq;
        const nextIdx = Math.min(idx, nextSeq.length - 1);
        goToSlide(nextIdx, nextSeq, isPlayingRef.current);
        showToast(`Ausgeblendet: ${active.name || 'Medium'} (in „Medien“ wiederherstellbar)`);
    }, [audio, clearSlideTimers, goToSlide, showToast, themes]);

    const handleUnhideMediaKey = useCallback((key: string) => {
        setHiddenMediaKeys((prev) => prev.filter((k) => k !== key));
    }, []);

    const handleUnhideAllMedia = useCallback(() => {
        setHiddenMediaKeys([]);
        showToast('Alle ausgeblendeten Medien wiederhergestellt');
    }, [showToast]);

    const handleReshuffleSlides = useCallback(() => {
        const nextSeed = Date.now() & 0x7fffffff;
        setShuffleSeed(nextSeed);
        shuffleSeedRef.current = nextSeed;
        showToast('Folien-Reihenfolge neu gemischt');
    }, [showToast]);

    const handleRotateMediaKey = useCallback(
        (slideKey: string, delta: 90 | -90 = 90) => {
            setMediaRotations((prev) => {
                const current = prev[slideKey] ?? 0;
                const nextVal = (((current + delta) % 360) + 360) % 360 as MediaRotation;
                const next = { ...prev };
                if (nextVal === 0) {
                    delete next[slideKey];
                } else {
                    next[slideKey] = nextVal;
                }
                showToast(nextVal === 0 ? 'Ausrichtung: Normal (0°)' : `Gedreht: ${nextVal}°`);
                return next;
            });
        },
        [showToast]
    );

    const handleRotateCurrentSlide = useCallback(
        (delta: 90 | -90 = 90) => {
            const active = sequenceRef.current[currentIndexRef.current];
            if (!active || (active.type !== 'image' && active.type !== 'video')) return;
            handleRotateMediaKey(active.slideKey, delta);
            showControlsTemporarily();
        },
        [handleRotateMediaKey, showControlsTemporarily]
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
                themes,
                settingsRef.current,
                new Set(hiddenMediaKeysRef.current),
                nextSeed,
                mediaTimestampsRef.current
            );
            if (!newSeq.length) return;

            const prevSlide =
                currentIndexRef.current >= 0 ? sequenceRef.current[currentIndexRef.current] ?? null : null;

            setSequence(newSeq);
            sequenceRef.current = newSeq;
            setSetupOpen(false);
            setupOpenRef.current = false;
            setIsStarted(true);
            isStartedRef.current = true;
            setControlsVisible(true);

            if (mode === 'apply' && prevSlide) {
                audio.preparePlaylist(settingsRef.current.audioShuffle, false);

                const preservedIdx = findPreservedSlideIndex(newSeq, prevSlide);
                const preservedSlide = newSeq[preservedIdx];
                const sameSlide = preservedSlide.slideKey === prevSlide.slideKey;

                currentIndexRef.current = preservedIdx;
                setCurrentIndex(preservedIdx);

                if (sameSlide) {
                    // Keep current visual slot active without flashing or resetting video playback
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
                    showToast('Änderungen übernommen');
                } else {
                    goToSlide(preservedIdx, newSeq, isPlayingRef.current);
                    showToast('Änderungen übernommen');
                }
            } else {
                // Fresh start or explicit restart (optionally in standby Einlass-Modus)
                const enterStandby = settingsRef.current.standbyMode;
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
        [audio, clearSlideTimers, goToSlide, scheduleSlideAdvance, showControlsTemporarily, showToast, themes]
    );

    // Preset handlers
    const handleSavePreset = useCallback(
        (name: string, includeThemes: boolean) => {
            const newPreset: PresentationPreset = {
                id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name,
                savedAt: new Date().toISOString(),
                settings: { ...settingsRef.current },
                themeOverrides: includeThemes ? extractThemeOverrides(themes) : undefined,
                hiddenMediaKeys:
                    includeThemes && hiddenMediaKeysRef.current.length > 0
                        ? [...hiddenMediaKeysRef.current]
                        : undefined,
                mediaRotations:
                    includeThemes && Object.keys(mediaRotations).length > 0
                        ? { ...mediaRotations }
                        : undefined,
            };

            setPresets((prev) => {
                const next = [newPreset, ...prev.filter((p) => p.name.toLowerCase() !== name.toLowerCase())];
                savePresets(next);
                return next;
            });
            showToast(`Preset „${name}“ gespeichert`);
        },
        [mediaRotations, showToast, themes]
    );

    const handleLoadPreset = useCallback(
        (preset: PresentationPreset) => {
            const nextSettings = { ...settingsRef.current, ...preset.settings };
            settingsRef.current = nextSettings;
            setSettings(nextSettings);
            saveSettings(nextSettings);

            if (preset.themeOverrides && themes.length > 0) {
                setThemes((prev) => applyThemeOverrides(prev, preset.themeOverrides));
            }
            if (preset.hiddenMediaKeys) {
                setHiddenMediaKeys(preset.hiddenMediaKeys);
            }
            if (preset.mediaRotations) {
                setMediaRotations(preset.mediaRotations);
            }

            showToast(`Preset „${preset.name}“ geladen`);
        },
        [showToast, themes.length]
    );

    const handleDeletePreset = useCallback(
        (id: string) => {
            setPresets((prev) => {
                const next = prev.filter((p) => p.id !== id);
                savePresets(next);
                return next;
            });
            showToast('Preset gelöscht');
        },
        [showToast]
    );

    const handleExportPreset = useCallback(
        (name: string, includeThemes: boolean) => {
            const preset: PresentationPreset = {
                id: `preset_${Date.now()}`,
                name,
                savedAt: new Date().toISOString(),
                settings: { ...settingsRef.current },
                themeOverrides: includeThemes ? extractThemeOverrides(themes) : undefined,
                hiddenMediaKeys:
                    includeThemes && hiddenMediaKeysRef.current.length > 0
                        ? [...hiddenMediaKeysRef.current]
                        : undefined,
                mediaRotations:
                    includeThemes && Object.keys(mediaRotations).length > 0
                        ? { ...mediaRotations }
                        : undefined,
            };
            exportPresetToJson(preset);
            showToast('Preset als JSON exportiert');
        },
        [mediaRotations, showToast, themes]
    );

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const overrides = includeThemes ? extractThemeOverrides(themes) : undefined;
            const hiddenList =
                includeThemes && hiddenMediaKeysRef.current.length > 0
                    ? hiddenMediaKeysRef.current
                    : undefined;
            const rotations =
                includeThemes && Object.keys(mediaRotations).length > 0
                    ? mediaRotations
                    : undefined;
            const dirHandle = directoryHandleRef.current;

            if (dirHandle) {
                try {
                    const json = buildFolderConfigJson(
                        { ...settingsRef.current },
                        overrides,
                        rootFolderName || 'Ordner-Konfiguration',
                        hiddenList,
                        rotations
                    );
                    await writeConfigToDirectory(dirHandle, FOLDER_CONFIG_FILENAME, json);
                    setFolderConfigStatus('saved');
                    showToast('snapshow.json direkt im Ordner gespeichert');
                    return;
                } catch (err) {
                    if (err instanceof Error && err.message === 'PERMISSION_DENIED') {
                        showToast('Schreibzugriff verweigert – stattdessen heruntergeladen');
                    } else {
                        showToast('Direktspeichern fehlgeschlagen – stattdessen heruntergeladen');
                    }
                }
            }

            exportFolderConfigToJson(
                { ...settingsRef.current },
                overrides,
                rootFolderName || 'Ordner-Konfiguration',
                hiddenList,
                rotations
            );
            showToast('snapshow.json heruntergeladen');
        },
        [mediaRotations, rootFolderName, showToast, themes]
    );

    const handleImportPresetFile = useCallback(
        async (file: File) => {
            try {
                const imported = await importPresetFromFile(file);
                setPresets((prev) => {
                    const next = [
                        imported,
                        ...prev.filter((p) => p.name.toLowerCase() !== imported.name.toLowerCase()),
                    ];
                    savePresets(next);
                    return next;
                });

                const nextSettings = { ...settingsRef.current, ...imported.settings };
                settingsRef.current = nextSettings;
                setSettings(nextSettings);
                saveSettings(nextSettings);

                if (imported.themeOverrides && themes.length > 0) {
                    setThemes((prev) => applyThemeOverrides(prev, imported.themeOverrides));
                }
                if (imported.hiddenMediaKeys) {
                    setHiddenMediaKeys(imported.hiddenMediaKeys);
                }
                if (imported.mediaRotations) {
                    setMediaRotations(imported.mediaRotations);
                }

                showToast(`Preset „${imported.name}“ importiert`);
            } catch {
                showToast('Ungültige Preset-Datei');
            }
        },
        [showToast, themes.length]
    );

    // Global keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const tag = (target?.tagName || '').toLowerCase();
            const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

            if (e.key === 'Escape') {
                if (overviewOpenRef.current) {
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
        openOverview,
        openSetup,
        setPlayingState,
        showControlsTemporarily,
        toggleBlackout,
        toggleFullscreen,
        toggleMute,
    ]);

    return (
        <div className="w-screen h-screen bg-[#09090b] text-[#f4f4f5] overflow-hidden relative">
            {/* Fullscreen double-buffered Stage */}
            <Stage
                slide={currentSlide}
                transitionNonce={transitionNonce}
                upcomingSlides={upcomingSlides}
                settings={settings}
                mediaDates={mediaDates}
                mediaRotations={mediaRotations}
                isPlaying={isPlaying}
                isStandby={isStandby}
                isMuted={isMuted}
                isBlackout={isBlackout}
                controlsVisible={isStarted && controlsVisible && !setupOpen && !overviewOpen}
                cursorHidden={cursorHidden && !setupOpen && !overviewOpen}
                onProgressChange={setProgressPct}
                onAdvanceSlide={handleAdvanceSlide}
                onPrevSlide={handlePrevSlide}
                onNextSlide={handleNextSlide}
                onToggleControls={handleToggleControls}
                onShowControls={showControlsTemporarily}
                onStartStandby={() => {
                    setPlayingState(true, true);
                    showControlsTemporarily();
                }}
                onToggleFullscreen={toggleFullscreen}
                onVideoError={() => showToast('Video konnte nicht abgespielt werden')}
            />

            {/* Subtle status feedback toast */}
            <div
                aria-live="polite"
                className={`fixed top-[max(1.25rem,env(safe-area-inset-top))] md:top-7 left-1/2 -translate-x-1/2 max-w-[calc(100vw-2rem)] truncate text-center px-5 py-2 rounded-full bg-[#141416]/88 border border-white/12 text-[#f4f4f5] text-xs md:text-sm font-medium backdrop-blur-xl z-[60] pointer-events-none transition-all duration-250 ${
                    toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2.5'
                }`}
            >
                {toastMsg}
            </div>

            {/* Floating Beamer control bar */}
            <ControlBar
                visible={isStarted && controlsVisible && !setupOpen && !overviewOpen}
                progressPct={progressPct}
                overallProgressPct={overallProgress.pct}
                overallProgressLabel={overallProgress.label}
                currentSlide={currentSlide}
                currentTrackName={audio.currentTrackName}
                trackPositionLabel={audio.trackPositionLabel}
                hasMultipleTracks={audioFiles.length > 1}
                isPlaying={isPlaying}
                isMuted={isMuted}
                isBlackout={isBlackout}
                isFullscreen={isFullscreen}
                onPrevTheme={() => handleJumpToTheme(-1)}
                onPrev={handlePrevSlide}
                onTogglePlay={() => {
                    if (isBlackout) {
                        toggleBlackout();
                    } else {
                        setPlayingState(!isPlaying, true);
                        showControlsTemporarily();
                    }
                }}
                onNext={handleNextSlide}
                onNextTheme={() => handleJumpToTheme(1)}
                onSkipTrack={handleSkipTrack}
                onRotateCurrentSlide={() => handleRotateCurrentSlide(90)}
                onHideCurrentSlide={handleHideCurrentSlide}
                onToggleMute={toggleMute}
                onToggleBlackout={toggleBlackout}
                onOpenOverview={openOverview}
                onOpenSettings={openSetup}
                onToggleFullscreen={toggleFullscreen}
                onMenuOpenChange={handleControlsMenuOpenChange}
            />

            {/* Thumbnail & Chapter overview overlay (G) */}
            <OverviewOverlay
                open={overviewOpen}
                sequence={sequence}
                currentIndex={currentIndex}
                videoDurations={videoDurations}
                mediaRotations={mediaRotations}
                captionStripPrefix={settings.captionStripPrefix}
                onSelectSlide={(idx) => {
                    const resumePlaying = wasPlayingBeforeOverviewRef.current && !isBlackoutRef.current;
                    setOverviewOpen(false);
                    overviewOpenRef.current = false;
                    isPlayingRef.current = resumePlaying;
                    setIsPlaying(resumePlaying);
                    goToSlide(idx, undefined, resumePlaying);
                    showControlsTemporarily();
                }}
                onRotateMediaKey={(slideKey) => handleRotateMediaKey(slideKey, 90)}
                onClose={() => closeOverview(true)}
            />

            {/* Setup & Settings overlay */}
            <SetupDialog
                open={setupOpen}
                activeTab={activeSetupTab}
                isStarted={isStarted}
                rootFolderName={rootFolderName}
                folderConfigStatus={folderConfigStatus}
                supportsDirectoryPicker={supportsDirectoryPicker}
                hasWritableFolder={hasWritableFolder}
                lastSavedFolderName={lastSavedFolder?.name ?? null}
                themes={themes}
                hiddenMediaKeys={hiddenMediaKeys}
                audioFiles={audioFiles}
                settings={settings}
                presets={presets}
                estimatedDurationSec={estimatedDurationSec}
                onTabChange={setActiveSetupTab}
                onClose={closeSetup}
                onFolderFilesSelected={handleFolderFilesSelected}
                onOpenWritableFolder={handleOpenWritableFolder}
                onReopenLastFolder={handleReopenLastFolder}
                onFolderDropped={handleFolderDropped}
                onUpdateSettings={updateSettings}
                onSelectTitlePreset={handleSelectTitlePreset}
                onUpdateActiveTitleColors={handleUpdateActiveTitleColors}
                onResetActiveTitleColors={handleResetActiveTitleColors}
                onSelectMediaPreset={handleSelectMediaPreset}
                onToggleStripPrefix={handleToggleStripPrefix}
                onToggleThemeEnabled={handleToggleThemeEnabled}
                onRenameTheme={handleRenameTheme}
                onMoveTheme={handleMoveTheme}
                onUnhideMediaKey={handleUnhideMediaKey}
                onUnhideAllMedia={handleUnhideAllMedia}
                onReshuffleSlides={handleReshuffleSlides}
                onStartOrApply={handleStartOrApply}
                onSavePreset={handleSavePreset}
                onLoadPreset={handleLoadPreset}
                onDeletePreset={handleDeletePreset}
                onExportPreset={handleExportPreset}
                onExportFolderConfig={handleExportFolderConfig}
                onImportPresetFile={handleImportPresetFile}
            />

            {/* Subtle offline indicator (shown only when offline) */}
            <OfflineIndicator />
        </div>
    );
}
