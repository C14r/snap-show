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
import { TestPatternOverlay } from './components/TestPatternOverlay';
import { useAudioEngine } from './hooks/useAudioEngine';
import {
    DEFAULT_GENERAL_TITLES,
    DEFAULT_INTRO_SUBTITLES,
    DEFAULT_INTRO_TITLES,
    DEFAULT_OUTRO_SUBTITLES,
    DEFAULT_OUTRO_TITLES,
    DEFAULT_SELECTED_FILES_LABELS,
    Lang,
    formatExifTimestampForLang,
    formatTopicCountForLang,
    getDefaultIntroOutro,
    getMessages,
    isSelectedFilesLabel,
    translatePresetName,
    useI18n,
} from './i18n';
import {
    AudioTrack,
    DEFAULT_TITLE_STYLE_COLORS,
    FOLDER_CONFIG_FILENAME,
    MediaDesignPreset,
    MediaRotation,
    PlayerSettings,
    SequenceSlide,
    ThemeGroup,
    TitleDesignPreset,
    ZipProgress,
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
    loadSettings,
    parseFolderConfigFile,
    saveSettings,
} from './utils/storage';
import { clearThumbCache } from './utils/thumbCache';
import { buildShowZipBlob, readZipToLibrary } from './utils/zipShow';

const AUTO_HIDE_DELAY_MS = 2800;

export default function App() {
    const { lang, m, fmt } = useI18n();
    const langRef = useRef<Lang>(lang);
    const prevLangRef = useRef<Lang>(lang);
    langRef.current = lang;

    const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
    const [rootFolderName, setRootFolderName] = useState<string>('');
    const [folderConfigStatus, setFolderConfigStatus] = useState<'loaded' | 'saved' | 'error' | null>(null);
    const [hasWritableFolder, setHasWritableFolder] = useState<boolean>(false);
    const [lastSavedFolder, setLastSavedFolder] = useState<StoredFolderHandle | null>(null);
    const [zipProgress, setZipProgress] = useState<ZipProgress | null>(null);
    const supportsDirectoryPicker = useMemo(() => isDirectoryPickerSupported(), []);
    const [themes, setThemes] = useState<ThemeGroup[]>([]);
    const [hiddenMediaKeys, setHiddenMediaKeys] = useState<string[]>([]);
    const [favoriteMediaKeys, setFavoriteMediaKeys] = useState<string[]>([]);
    const [mediaRotations, setMediaRotations] = useState<Record<string, MediaRotation>>({});
    const [chapterMediaOrders, setChapterMediaOrders] = useState<Record<string, string[]>>({});
    const [shuffleSeed, setShuffleSeed] = useState<number>(1);
    const [audioFiles, setAudioFiles] = useState<AudioTrack[]>([]);

    const [sequence, setSequence] = useState<SequenceSlide[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(-1);
    const [transitionNonce, setTransitionNonce] = useState<number>(0);

    const [isStarted, setIsStarted] = useState<boolean>(false);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isStandby, setIsStandby] = useState<boolean>(false);
    const [showEnded, setShowEnded] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isBlackout, setIsBlackout] = useState<boolean>(false);
    const [overviewOpen, setOverviewOpen] = useState<boolean>(false);
    const [overviewInitialChapterId, setOverviewInitialChapterId] = useState<string | null>(null);
    const [openedOverviewFromSetup, setOpenedOverviewFromSetup] = useState<boolean>(false);
    const [testPatternOpen, setTestPatternOpen] = useState<boolean>(false);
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
    const returnToSetupAfterOverviewRef = useRef<boolean>(false);
    const zipBusyRef = useRef<boolean>(false);

    const audio = useAudioEngine({ settings, isMuted });

    const hiddenKeySet = useMemo(() => new Set(hiddenMediaKeys), [hiddenMediaKeys]);
    const favoriteKeySet = useMemo(() => new Set(favoriteMediaKeys), [favoriteMediaKeys]);

    // Mirror state for stable callbacks & keyboard handler
    const sequenceRef = useRef(sequence);
    const currentIndexRef = useRef(currentIndex);
    const isPlayingRef = useRef(isPlaying);
    const isStandbyRef = useRef(isStandby);
    const showEndedRef = useRef(showEnded);
    const isStartedRef = useRef(isStarted);
    const setupOpenRef = useRef(setupOpen);
    const overviewOpenRef = useRef(overviewOpen);
    const isBlackoutRef = useRef(isBlackout);
    const settingsRef = useRef(settings);
    const themesRef = useRef(themes);
    const hiddenMediaKeysRef = useRef(hiddenMediaKeys);
    const favoriteMediaKeysRef = useRef(favoriteMediaKeys);
    const chapterMediaOrdersRef = useRef(chapterMediaOrders);
    const shuffleSeedRef = useRef(shuffleSeed);
    const controlsVisibleRef = useRef(controlsVisible);
    const mobileMenuOpenRef = useRef(false);

    sequenceRef.current = sequence;
    currentIndexRef.current = currentIndex;
    isPlayingRef.current = isPlaying;
    isStandbyRef.current = isStandby;
    showEndedRef.current = showEnded;
    isStartedRef.current = isStarted;
    setupOpenRef.current = setupOpen;
    overviewOpenRef.current = overviewOpen;
    isBlackoutRef.current = isBlackout;
    settingsRef.current = settings;
    themesRef.current = themes;
    hiddenMediaKeysRef.current = hiddenMediaKeys;
    favoriteMediaKeysRef.current = favoriteMediaKeys;
    chapterMediaOrdersRef.current = chapterMediaOrders;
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
        () => estimateTotalDurationSec(themes, settings, videoDurations, hiddenKeySet, favoriteKeySet),
        [themes, settings, videoDurations, hiddenKeySet, favoriteKeySet]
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
            parts.push(formatRemainingTime(remainingSec, lang));
        }

        return { pct, label: parts.join(' · ') };
    }, [sequence, currentIndex, videoDurations, settings.videoMaxDuration, progressPct, lang]);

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
            const favList = favoriteMediaKeys.length > 0 ? favoriteMediaKeys : undefined;
            const orders = Object.keys(chapterMediaOrders).length > 0 ? chapterMediaOrders : undefined;
            const json = buildFolderConfigJson(
                settings,
                overrides,
                rootFolderName || m.defaults.folderConfigName,
                hiddenList,
                mediaRotations,
                favList,
                orders
            );
            writeConfigToDirectorySilent(handle, FOLDER_CONFIG_FILENAME, json)
                .then((ok) => {
                    if (ok) {
                        setFolderConfigStatus('saved');
                    } else {
                        setHasWritableFolder(false);
                    }
                })
                .catch(() => {});
        }, 900);

        return () => {
            if (autoSaveTimerRef.current !== null) {
                window.clearTimeout(autoSaveTimerRef.current);
            }
        };
    }, [
        settings,
        themes,
        hiddenMediaKeys,
        favoriteMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        hasWritableFolder,
        rootFolderName,
        m.defaults.folderConfigName,
    ]);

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
        clearThumbCache();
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
                    if (settingsRef.current.fadeOutOnEnd) {
                        setShowEnded(true);
                        showEndedRef.current = true;
                        audio.fadeOutToStop(2400);
                    } else {
                        audio.setPlaybackState(false, false, settingsRef.current.videoAudioMode);
                        showToast(getMessages(langRef.current).toasts.showEnded);
                    }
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

            if (showEndedRef.current) {
                setShowEnded(false);
                showEndedRef.current = false;
            }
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
            if (settingsRef.current.fadeOutOnEnd) {
                setShowEnded(true);
                showEndedRef.current = true;
                audio.fadeOutToStop(2400);
            } else {
                audio.setPlaybackState(false, false, settingsRef.current.videoAudioMode);
                showToast(getMessages(langRef.current).toasts.showEnded);
            }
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
                if (feedback) showToast(getMessages(langRef.current).toasts.playing);
            } else {
                if (slide && !isVideo) {
                    const elapsed = Date.now() - slideStartedAtRef.current;
                    slideRemainingMsRef.current = Math.max(0, slideRemainingMsRef.current - elapsed);
                    clearSlideTimers();
                }
                if (feedback) showToast(getMessages(langRef.current).toasts.paused);
            }
        },
        [audio, clearSlideTimers, goToSlide, showToast]
    );

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            const t = getMessages(langRef.current).toasts;
            showToast(next ? t.soundOff : t.soundOn);
            return next;
        });
        showControlsTemporarily();
    }, [showControlsTemporarily, showToast]);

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
    }, [setPlayingState, showControlsTemporarily, showToast]);

    const openOverview = useCallback(() => {
        if (!isStartedRef.current || setupOpenRef.current) return;
        wasPlayingBeforeOverviewRef.current = isPlayingRef.current;
        returnToSetupAfterOverviewRef.current = false;
        setOpenedOverviewFromSetup(false);
        setOverviewInitialChapterId(null);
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

    const handleOpenOverviewFromSetup = useCallback((chapterId?: string) => {
        const previewSeq = buildSequence(
            themesRef.current,
            settingsRef.current,
            new Set(hiddenMediaKeysRef.current),
            shuffleSeedRef.current,
            mediaTimestampsRef.current,
            new Set(favoriteMediaKeysRef.current),
            chapterMediaOrdersRef.current,
            langRef.current
        );
        if (!previewSeq.length) {
            showToast(getMessages(langRef.current).toasts.noMediaToSort);
            return;
        }
        const prevSlide =
            isStartedRef.current && currentIndexRef.current >= 0
                ? sequenceRef.current[currentIndexRef.current] ?? null
                : null;
        setSequence(previewSeq);
        sequenceRef.current = previewSeq;
        if (prevSlide) {
            const preservedIdx = findPreservedSlideIndex(previewSeq, prevSlide);
            currentIndexRef.current = preservedIdx;
            setCurrentIndex(preservedIdx);
        }
        returnToSetupAfterOverviewRef.current = true;
        setOpenedOverviewFromSetup(true);
        setOverviewInitialChapterId(chapterId ?? null);
        setSetupOpen(false);
        setupOpenRef.current = false;
        setOverviewOpen(true);
        overviewOpenRef.current = true;
        setCursorHidden(false);
    }, [showToast]);

    const closeOverview = useCallback(
        (resume = true) => {
            if (!overviewOpenRef.current) return;
            setOverviewOpen(false);
            overviewOpenRef.current = false;
            setOverviewInitialChapterId(null);
            if (returnToSetupAfterOverviewRef.current) {
                returnToSetupAfterOverviewRef.current = false;
                setOpenedOverviewFromSetup(false);
                setSetupOpen(true);
                setupOpenRef.current = true;
                return;
            }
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
            showToast(
                fmt(getMessages(langRef.current).toasts.titleDesign, {
                    name: translatePresetName(preset.id, preset.name, langRef.current),
                })
            );
        },
        [fmt, showToast]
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
        showToast(getMessages(langRef.current).toasts.colorsReset);
    }, [showToast]);

    const handleSelectMediaPreset = useCallback(
        (preset: MediaDesignPreset) => {
            setSettings((prev) => {
                const next = applyMediaPresetToSettings(prev, preset);
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
            showToast(
                fmt(getMessages(langRef.current).toasts.mediaDesign, {
                    name: translatePresetName(preset.id, preset.name, langRef.current),
                })
            );
        },
        [fmt, showToast]
    );

    const applyParsedLibrary = useCallback(
        (parsed: ParsedMediaLibrary, sourceLabel: 'ordner' | 'zip' = 'ordner') => {
            clearSlideTimers();
            audio.pauseImmediate();
            revokeAllBlobs();

            skipNextAutoSaveRef.current = true;
            blobUrlsRef.current = parsed.blobUrls;
            setRootFolderName(parsed.rootFolderName);
            setFolderConfigStatus(null);
            setThemes(parsed.themes);
            setHiddenMediaKeys([]);
            setFavoriteMediaKeys([]);
            setMediaRotations({});
            setChapterMediaOrders({});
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
            setShowEnded(false);
            showEndedRef.current = false;
            setIsBlackout(false);
            setOverviewOpen(false);
            setTestPatternOpen(false);
            setControlsVisible(false);

            const runId = probeRunIdRef.current + 1;
            probeRunIdRef.current = runId;

            const totalMedia = parsed.themes.reduce((sum, t) => sum + t.items.length, 0);

            const folderTitle =
                parsed.rootFolderName && !isSelectedFilesLabel(parsed.rootFolderName)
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
                        if (config.favoriteMediaKeys) {
                            setFavoriteMediaKeys(config.favoriteMediaKeys);
                        }
                        if (config.mediaRotations) {
                            setMediaRotations(config.mediaRotations);
                        }
                        if (config.chapterMediaOrders) {
                            setChapterMediaOrders(config.chapterMediaOrders);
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
                        const t = getMessages(langRef.current).toasts;
                        showToast(
                            totalMedia > 0
                                ? sourceLabel === 'zip'
                                    ? fmt(t.zipWithConfigLoaded, { name: parsed.rootFolderName })
                                    : fmt(t.folderWithConfigLoaded, { name: parsed.rootFolderName })
                                : t.configLoadedNoMedia
                        );
                    })
                    .catch(() => {
                        if (probeRunIdRef.current !== runId) return;
                        setFolderConfigStatus('error');
                        showToast(getMessages(langRef.current).toasts.configReadError);
                    });
            } else if (totalMedia === 0) {
                showToast(getMessages(langRef.current).toasts.noSupportedMedia);
            } else {
                const activeLang = langRef.current;
                const t = getMessages(activeLang).toasts;
                showToast(
                    sourceLabel === 'zip'
                        ? fmt(t.zipLoaded, {
                              name: parsed.rootFolderName,
                              count: formatTopicCountForLang(parsed.themes.length, activeLang),
                          })
                        : fmt(t.folderLoaded, { name: parsed.rootFolderName })
                );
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
                            batch[item.key] = formatExifTimestampForLang(info.timestampMs, langRef.current);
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
        [audio, clearSlideTimers, fmt, revokeAllBlobs, showToast]
    );

    const handleFolderFilesSelected = useCallback(
        (files: FileList) => {
            directoryHandleRef.current = null;
            setHasWritableFolder(false);
            const parsed = parseFileList(files, settingsRef.current.stripPrefix, langRef.current);
            applyParsedLibrary(parsed, 'ordner');
        },
        [applyParsedLibrary]
    );

    const handleZipFileSelected = useCallback(
        async (file: File) => {
            if (zipBusyRef.current) return;
            zipBusyRef.current = true;
            setZipProgress({ mode: 'import', done: 0, total: 1 });
            try {
                const parsed = await readZipToLibrary(
                    file,
                    settingsRef.current.stripPrefix,
                    (progress) => setZipProgress(progress),
                    langRef.current
                );
                directoryHandleRef.current = null;
                setHasWritableFolder(false);
                applyParsedLibrary(parsed, 'zip');
            } catch (err) {
                const t = getMessages(langRef.current).toasts;
                if (err instanceof Error && err.message === 'INVALID_ZIP') {
                    showToast(t.zipInvalid);
                } else {
                    showToast(t.zipLoadError);
                }
            } finally {
                zipBusyRef.current = false;
                setZipProgress(null);
            }
        },
        [applyParsedLibrary, showToast]
    );

    const handleOpenWritableFolder = useCallback(async () => {
        try {
            const result = await openFolderWithPicker(settingsRef.current.stripPrefix, langRef.current);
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
            const t = getMessages(langRef.current).toasts;
            if (err instanceof DOMException && err.name === 'SecurityError') {
                showToast(t.writableBlocked);
            } else {
                showToast(t.writableError);
            }
        }
    }, [applyParsedLibrary, showToast]);

    const handleReopenLastFolder = useCallback(async () => {
        if (!lastSavedFolder) return;
        try {
            const { library, writable } = await readFolderFromHandle(
                lastSavedFolder.handle,
                settingsRef.current.stripPrefix,
                langRef.current
            );
            directoryHandleRef.current = lastSavedFolder.handle;
            setHasWritableFolder(writable);
            applyParsedLibrary(library);
            if (!writable) {
                window.setTimeout(() => {
                    showToast(getMessages(langRef.current).toasts.readOnlyReopen);
                }, 100);
            }
        } catch {
            showToast(getMessages(langRef.current).toasts.reopenError);
        }
    }, [applyParsedLibrary, lastSavedFolder, showToast]);

    const handleFolderDropped = useCallback(
        async (dataTransfer: DataTransfer) => {
            // Route a single dropped .zip file straight to the local ZIP importer
            const droppedFiles = Array.from(dataTransfer.files || []);
            const firstEntry = dataTransfer.items?.[0] as
                | (DataTransferItem & {
                      webkitGetAsEntry?: () => { isDirectory: boolean; isFile: boolean } | null;
                  })
                | undefined;
            const entryInfo = firstEntry?.webkitGetAsEntry?.();
            if (
                droppedFiles.length === 1 &&
                (!entryInfo || entryInfo.isFile) &&
                /\.zip$/i.test(droppedFiles[0].name)
            ) {
                await handleZipFileSelected(droppedFiles[0]);
                return;
            }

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

            const parsed = await parseDataTransfer(dataTransfer, settingsRef.current.stripPrefix, langRef.current);
            const droppedHandle = handlePromise ? await handlePromise : null;
            directoryHandleRef.current = droppedHandle;
            let droppedWritable = false;
            if (droppedHandle) {
                droppedWritable = droppedHandle.queryPermission
                    ? (await droppedHandle.queryPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted'
                    : true;
                saveLastDirectoryHandle(droppedHandle, droppedHandle.name);
                setLastSavedFolder({
                    name: droppedHandle.name,
                    handle: droppedHandle,
                    savedAt: new Date().toISOString(),
                });
            }
            setHasWritableFolder(droppedWritable);
            applyParsedLibrary(parsed, 'ordner');
        },
        [applyParsedLibrary, handleZipFileSelected]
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
            mediaTimestampsRef.current,
            new Set(favoriteMediaKeysRef.current),
            chapterMediaOrdersRef.current,
            langRef.current
        );

        if (!nextSeq.length) {
            clearSlideTimers();
            audio.pauseImmediate();
            setSequence([]);
            setCurrentIndex(-1);
            setIsStarted(false);
            setIsPlaying(false);
            setSetupOpen(true);
            showToast(getMessages(langRef.current).toasts.allMediaHidden);
            return;
        }

        setSequence(nextSeq);
        sequenceRef.current = nextSeq;
        const nextIdx = Math.min(idx, nextSeq.length - 1);
        goToSlide(nextIdx, nextSeq, isPlayingRef.current);
        const msgs = getMessages(langRef.current);
        showToast(fmt(msgs.toasts.itemHidden, { name: active.name || msgs.defaults.mediaFallback }));
    }, [audio, clearSlideTimers, fmt, goToSlide, showToast, themes]);

    const handleUnhideMediaKey = useCallback((key: string) => {
        setHiddenMediaKeys((prev) => prev.filter((k) => k !== key));
    }, []);

    const handleUnhideAllMedia = useCallback(() => {
        setHiddenMediaKeys([]);
        showToast(getMessages(langRef.current).toasts.allMediaRestored);
    }, [showToast]);

    const rebuildSequencePreservingCurrent = useCallback(
        (
            nextFavorites: string[],
            nextOrders: Record<string, string[]>
        ) => {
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
        []
    );

    const handleToggleFavoriteKey = useCallback(
        (slideKey: string) => {
            const currentList = favoriteMediaKeysRef.current;
            const isFav = currentList.includes(slideKey);
            const nextList = isFav
                ? currentList.filter((k) => k !== slideKey)
                : [...currentList, slideKey];
            favoriteMediaKeysRef.current = nextList;
            setFavoriteMediaKeys(nextList);
            if (isStartedRef.current || overviewOpenRef.current) {
                rebuildSequencePreservingCurrent(nextList, chapterMediaOrdersRef.current);
            }
            const t = getMessages(langRef.current).toasts;
            showToast(isFav ? t.favoriteRemoved : t.favoriteAdded);
        },
        [rebuildSequencePreservingCurrent, showToast]
    );

    const handleToggleFavoriteCurrent = useCallback(() => {
        const active = sequenceRef.current[currentIndexRef.current];
        if (!active || active.type !== 'image') return;
        handleToggleFavoriteKey(active.slideKey);
        showControlsTemporarily();
    }, [handleToggleFavoriteKey, showControlsTemporarily]);

    const handleReorderChapterMedia = useCallback(
        (chapterRawName: string, orderedMediaKeys: string[]) => {
            const nextOrders = {
                ...chapterMediaOrdersRef.current,
                [chapterRawName]: orderedMediaKeys,
            };
            chapterMediaOrdersRef.current = nextOrders;
            setChapterMediaOrders(nextOrders);
            rebuildSequencePreservingCurrent(favoriteMediaKeysRef.current, nextOrders);
        },
        [rebuildSequencePreservingCurrent]
    );

    const handleResetChapterOrder = useCallback(
        (chapterRawName: string) => {
            const nextOrders = { ...chapterMediaOrdersRef.current };
            delete nextOrders[chapterRawName];
            chapterMediaOrdersRef.current = nextOrders;
            setChapterMediaOrders(nextOrders);
            rebuildSequencePreservingCurrent(favoriteMediaKeysRef.current, nextOrders);
            showToast(getMessages(langRef.current).toasts.chapterOrderReset);
        },
        [rebuildSequencePreservingCurrent, showToast]
    );

    const handleReshuffleSlides = useCallback(() => {
        const nextSeed = Date.now() & 0x7fffffff;
        setShuffleSeed(nextSeed);
        shuffleSeedRef.current = nextSeed;
        showToast(getMessages(langRef.current).toasts.slidesReshuffled);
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
                const t = getMessages(langRef.current).toasts;
                showToast(nextVal === 0 ? t.rotationReset : fmt(t.rotated, { deg: nextVal }));
                return next;
            });
        },
        [fmt, showToast]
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

    // Sync untouched defaults, general chapter title, EXIF date format, and active sequence when language changes
    useEffect(() => {
        if (prevLangRef.current === lang) return;
        prevLangRef.current = lang;
        skipNextAutoSaveRef.current = true;

        const msgs = getMessages(lang);
        const defaults = getDefaultIntroOutro(lang);

        const prevSettings = settingsRef.current;
        const settingsPatch: Partial<PlayerSettings> = {};
        if (DEFAULT_INTRO_TITLES.has(prevSettings.introTitle)) settingsPatch.introTitle = defaults.introTitle;
        if (DEFAULT_INTRO_SUBTITLES.has(prevSettings.introSubtitle)) settingsPatch.introSubtitle = defaults.introSubtitle;
        if (DEFAULT_OUTRO_TITLES.has(prevSettings.outroTitle)) settingsPatch.outroTitle = defaults.outroTitle;
        if (DEFAULT_OUTRO_SUBTITLES.has(prevSettings.outroSubtitle)) settingsPatch.outroSubtitle = defaults.outroSubtitle;
        if (Object.keys(settingsPatch).length > 0) {
            const nextSettings = { ...prevSettings, ...settingsPatch };
            settingsRef.current = nextSettings;
            setSettings(nextSettings);
            saveSettings(nextSettings);
        }

        const prevThemes = themesRef.current;
        if (prevThemes.length > 0) {
            let themesChanged = false;
            const nextThemes = prevThemes.map((t) => {
                if (t.id === '__Allgemein__') {
                    const nextRaw = DEFAULT_GENERAL_TITLES.has(t.rawName) ? msgs.defaults.generalChapter : t.rawName;
                    const nextCustom = DEFAULT_GENERAL_TITLES.has(t.customTitle)
                        ? msgs.defaults.generalChapter
                        : t.customTitle;
                    if (nextRaw !== t.rawName || nextCustom !== t.customTitle) {
                        themesChanged = true;
                        return { ...t, rawName: nextRaw, customTitle: nextCustom };
                    }
                }
                return t;
            });
            if (themesChanged) {
                themesRef.current = nextThemes;
                setThemes(nextThemes);
            }
        }

        setRootFolderName((prev) =>
            DEFAULT_SELECTED_FILES_LABELS.has(prev) ? msgs.defaults.selectedFiles : prev
        );

        const tsEntries = Object.entries(mediaTimestampsRef.current);
        if (tsEntries.length > 0) {
            const reformatted: Record<string, string> = {};
            for (const [key, ts] of tsEntries) {
                reformatted[key] = formatExifTimestampForLang(ts, lang);
            }
            setMediaDates(reformatted);
        }

        if (isStartedRef.current || overviewOpenRef.current) {
            rebuildSequencePreservingCurrent(
                favoriteMediaKeysRef.current,
                chapterMediaOrdersRef.current
            );
        }
    }, [lang, rebuildSequencePreservingCurrent]);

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
                mediaTimestampsRef.current,
                new Set(favoriteMediaKeysRef.current),
                chapterMediaOrdersRef.current,
                langRef.current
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
                    showToast(getMessages(langRef.current).toasts.changesApplied);
                } else {
                    goToSlide(preservedIdx, newSeq, isPlayingRef.current);
                    showToast(getMessages(langRef.current).toasts.changesApplied);
                }
            } else {
                // Fresh start or explicit restart (optionally in standby mode)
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
        [audio, clearSlideTimers, goToSlide, scheduleSlideAdvance, showControlsTemporarily, showToast, themes]
    );

    // Export complete folder losslessly as ZIP (including hidden media, audio, and snapshow.json)
    const handleExportZip = useCallback(async () => {
        if (zipBusyRef.current) return;
        const totalMedia = themes.reduce((sum, t) => sum + t.items.length, 0);
        if (totalMedia === 0) {
            showToast(getMessages(langRef.current).toasts.noMediaToExport);
            return;
        }
        zipBusyRef.current = true;
        setZipProgress({ mode: 'export', done: 0, total: totalMedia + audioFiles.length + 1 });
        try {
            const result = await buildShowZipBlob({
                rootFolderName,
                themes,
                audioFiles,
                settings: { ...settingsRef.current },
                hiddenMediaKeys: [...hiddenMediaKeysRef.current],
                favoriteMediaKeys: [...favoriteMediaKeysRef.current],
                mediaRotations: { ...mediaRotations },
                chapterMediaOrders: { ...chapterMediaOrdersRef.current },
                onProgress: (progress) => setZipProgress(progress),
            });
            const url = URL.createObjectURL(result.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = result.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast(fmt(getMessages(langRef.current).toasts.zipExported, { count: result.fileCount }));
        } catch {
            showToast(getMessages(langRef.current).toasts.zipExportError);
        } finally {
            zipBusyRef.current = false;
            setZipProgress(null);
        }
    }, [audioFiles, fmt, mediaRotations, rootFolderName, showToast, themes]);

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const overrides = includeThemes ? extractThemeOverrides(themes) : undefined;
            const hiddenList =
                includeThemes && hiddenMediaKeysRef.current.length > 0
                    ? hiddenMediaKeysRef.current
                    : undefined;
            const favList =
                includeThemes && favoriteMediaKeysRef.current.length > 0
                    ? favoriteMediaKeysRef.current
                    : undefined;
            const rotations =
                includeThemes && Object.keys(mediaRotations).length > 0
                    ? mediaRotations
                    : undefined;
            const orders =
                includeThemes && Object.keys(chapterMediaOrdersRef.current).length > 0
                    ? chapterMediaOrdersRef.current
                    : undefined;
            const dirHandle = directoryHandleRef.current;

            const fallbackName = getMessages(langRef.current).defaults.folderConfigName;
            const t = getMessages(langRef.current).toasts;

            if (dirHandle) {
                try {
                    const json = buildFolderConfigJson(
                        { ...settingsRef.current },
                        overrides,
                        rootFolderName || fallbackName,
                        hiddenList,
                        rotations,
                        favList,
                        orders
                    );
                    await writeConfigToDirectory(dirHandle, FOLDER_CONFIG_FILENAME, json);
                    setHasWritableFolder(true);
                    setFolderConfigStatus('saved');
                    showToast(t.configSavedDirect);
                    return;
                } catch (err) {
                    if (err instanceof Error && err.message === 'PERMISSION_DENIED') {
                        showToast(t.configPermissionFallback);
                    } else {
                        showToast(t.configWriteFallback);
                    }
                }
            }

            exportFolderConfigToJson(
                { ...settingsRef.current },
                overrides,
                rootFolderName || fallbackName,
                hiddenList,
                rotations,
                favList,
                orders
            );
            showToast(t.configDownloaded);
        },
        [mediaRotations, rootFolderName, showToast, themes]
    );

    const handleImportFolderConfigFile = useCallback(
        async (file: File) => {
            const t = getMessages(langRef.current).toasts;
            try {
                const config = await parseFolderConfigFile(file);
                skipNextAutoSaveRef.current = true;
                const nextSettings = { ...settingsRef.current, ...config.settings };
                settingsRef.current = nextSettings;
                setSettings(nextSettings);
                saveSettings(nextSettings);

                if (config.hiddenMediaKeys) {
                    setHiddenMediaKeys(config.hiddenMediaKeys);
                    hiddenMediaKeysRef.current = config.hiddenMediaKeys;
                }
                if (config.favoriteMediaKeys) {
                    setFavoriteMediaKeys(config.favoriteMediaKeys);
                    favoriteMediaKeysRef.current = config.favoriteMediaKeys;
                }
                if (config.mediaRotations) {
                    setMediaRotations(config.mediaRotations);
                }
                if (config.chapterMediaOrders) {
                    setChapterMediaOrders(config.chapterMediaOrders);
                    chapterMediaOrdersRef.current = config.chapterMediaOrders;
                }

                if (themes.length > 0 && (config.themeOverrides || config.settings.stripPrefix !== undefined)) {
                    setThemes((prev) => {
                        let updated = prev;
                        if (config.settings.stripPrefix !== undefined) {
                            updated = updated.map((theme) => ({
                                ...theme,
                                customTitle: cleanFolderTitle(theme.rawName, nextSettings.stripPrefix),
                            }));
                        }
                        if (config.themeOverrides) {
                            updated = applyThemeOverrides(updated, config.themeOverrides);
                        }
                        return updated;
                    });
                }

                setFolderConfigStatus('loaded');
                showToast(t.configApplied);
            } catch {
                setFolderConfigStatus('error');
                showToast(t.configReadError);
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
                showEnded={showEnded}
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
                onRestartShow={() => handleStartOrApply('restart')}
                onToggleFullscreen={toggleFullscreen}
                onVideoError={() => showToast(getMessages(langRef.current).toasts.videoError)}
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
                volume={settings.volume}
                isCurrentFavorite={
                    Boolean(currentSlide && currentSlide.type === 'image' && favoriteKeySet.has(currentSlide.slideKey))
                }
                isBlackout={isBlackout}
                isFullscreen={isFullscreen}
                onPrevTheme={() => handleJumpToTheme(-1)}
                onPrev={handlePrevSlide}
                onTogglePlay={() => {
                    if (isBlackout) {
                        toggleBlackout();
                    } else if (showEnded) {
                        handleStartOrApply('restart');
                    } else {
                        setPlayingState(!isPlaying, true);
                        showControlsTemporarily();
                    }
                }}
                onNext={handleNextSlide}
                onNextTheme={() => handleJumpToTheme(1)}
                onSkipTrack={handleSkipTrack}
                onRotateCurrentSlide={() => handleRotateCurrentSlide(90)}
                onToggleFavoriteCurrent={handleToggleFavoriteCurrent}
                onHideCurrentSlide={handleHideCurrentSlide}
                onToggleMute={toggleMute}
                onVolumeChange={(volume) => updateSettings({ volume })}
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
                initialChapterId={overviewInitialChapterId}
                openedFromSetup={openedOverviewFromSetup}
                videoDurations={videoDurations}
                mediaRotations={mediaRotations}
                favoriteMediaKeys={favoriteKeySet}
                chapterMediaOrders={chapterMediaOrders}
                slideShuffle={settings.slideShuffle}
                captionStripPrefix={settings.captionStripPrefix}
                onSelectSlide={(idx) => {
                    const fromSetup = returnToSetupAfterOverviewRef.current;
                    returnToSetupAfterOverviewRef.current = false;
                    setOpenedOverviewFromSetup(false);
                    setOverviewInitialChapterId(null);
                    setOverviewOpen(false);
                    overviewOpenRef.current = false;

                    if (fromSetup && !isStartedRef.current) {
                        audio.preparePlaylist(settingsRef.current.audioShuffle, true);
                        setIsStarted(true);
                        isStartedRef.current = true;
                        isPlayingRef.current = true;
                        setIsPlaying(true);
                        goToSlide(idx, undefined, true);
                        showControlsTemporarily();
                        return;
                    }

                    const resumePlaying = fromSetup
                        ? isPlayingRef.current
                        : wasPlayingBeforeOverviewRef.current && !isBlackoutRef.current;
                    isPlayingRef.current = resumePlaying;
                    setIsPlaying(resumePlaying);
                    goToSlide(idx, undefined, resumePlaying);
                    showControlsTemporarily();
                }}
                onRotateMediaKey={(slideKey) => handleRotateMediaKey(slideKey, 90)}
                onToggleFavoriteKey={handleToggleFavoriteKey}
                onReorderChapterMedia={handleReorderChapterMedia}
                onResetChapterOrder={handleResetChapterOrder}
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
                zipProgress={zipProgress}
                estimatedDurationSec={estimatedDurationSec}
                onTabChange={setActiveSetupTab}
                onClose={closeSetup}
                onFolderFilesSelected={handleFolderFilesSelected}
                onZipFileSelected={handleZipFileSelected}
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
                onOpenTestPattern={() => setTestPatternOpen(true)}
                onOpenOverview={handleOpenOverviewFromSetup}
                onStartOrApply={handleStartOrApply}
                onExportZip={handleExportZip}
                onExportFolderConfig={handleExportFolderConfig}
                onImportFolderConfigFile={handleImportFolderConfigFile}
            />

            {/* Beamer calibration test pattern overlay */}
            <TestPatternOverlay
                open={testPatternOpen}
                safeAreaPct={settings.safeAreaPct}
                brightnessPct={settings.brightnessPct}
                contrastPct={settings.contrastPct}
                onClose={() => setTestPatternOpen(false)}
            />

            {/* Subtle offline indicator (shown only when offline) */}
            <OfflineIndicator />
        </div>
    );
}
