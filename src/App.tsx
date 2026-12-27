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
    FOLDER_CONFIG_FILENAME,
    PlayerSettings,
    PresentationPreset,
    SequenceSlide,
    ThemeGroup,
} from './types/player';
import {
    FileSystemDirectoryHandleLike,
    ParsedMediaLibrary,
    applyThemeOverrides,
    buildSequence,
    cleanFolderTitle,
    estimateTotalDurationSec,
    extractThemeOverrides,
    findPreservedSlideIndex,
    isDirectoryPickerSupported,
    openFolderWithPicker,
    parseDataTransfer,
    parseFileList,
    probeVideoDuration,
    writeConfigToDirectory,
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
    const supportsDirectoryPicker = useMemo(() => isDirectoryPickerSupported(), []);
    const [themes, setThemes] = useState<ThemeGroup[]>([]);
    const [audioFiles, setAudioFiles] = useState<AudioTrack[]>([]);

    const [sequence, setSequence] = useState<SequenceSlide[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(-1);
    const [transitionNonce, setTransitionNonce] = useState<number>(0);

    const [isStarted, setIsStarted] = useState<boolean>(false);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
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

    const blobUrlsRef = useRef<string[]>([]);
    const directoryHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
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

    // Mirror state for stable callbacks & keyboard handler
    const sequenceRef = useRef(sequence);
    const currentIndexRef = useRef(currentIndex);
    const isPlayingRef = useRef(isPlaying);
    const isStartedRef = useRef(isStarted);
    const setupOpenRef = useRef(setupOpen);
    const overviewOpenRef = useRef(overviewOpen);
    const isBlackoutRef = useRef(isBlackout);
    const settingsRef = useRef(settings);

    sequenceRef.current = sequence;
    currentIndexRef.current = currentIndex;
    isPlayingRef.current = isPlaying;
    isStartedRef.current = isStarted;
    setupOpenRef.current = setupOpen;
    overviewOpenRef.current = overviewOpen;
    isBlackoutRef.current = isBlackout;
    settingsRef.current = settings;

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
        () => estimateTotalDurationSec(themes, settings, videoDurations),
        [themes, settings, videoDurations]
    );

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
        setCursorHidden(false);
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
        }
        hideControlsTimerRef.current = window.setTimeout(() => {
            if (!setupOpenRef.current && !overviewOpenRef.current) {
                setControlsVisible(false);
                setCursorHidden(true);
            }
        }, AUTO_HIDE_DELAY_MS);
    }, []);

    useEffect(() => {
        const onMove = () => showControlsTemporarily();
        window.addEventListener('mousemove', onMove, { passive: true });
        window.addEventListener('touchstart', onMove, { passive: true });
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('touchstart', onMove);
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
        goToSlide(currentIndexRef.current - 1);
        showControlsTemporarily();
    }, [goToSlide, showControlsTemporarily]);

    const handleNextSlide = useCallback(() => {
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
            saveSettings(next);
            return next;
        });
    }, []);

    const applyParsedLibrary = useCallback(
        (parsed: ParsedMediaLibrary) => {
            clearSlideTimers();
            audio.pauseImmediate();
            revokeAllBlobs();

            blobUrlsRef.current = parsed.blobUrls;
            setRootFolderName(parsed.rootFolderName);
            setFolderConfigStatus(null);
            setThemes(parsed.themes);
            setAudioFiles(parsed.audioFiles);
            setVideoDurations({});
            audio.setTracks(parsed.audioFiles);

            setSequence([]);
            setCurrentIndex(-1);
            setProgressPct(0);
            setIsStarted(false);
            setIsPlaying(false);
            setIsBlackout(false);
            setOverviewOpen(false);
            setControlsVisible(false);

            const runId = probeRunIdRef.current + 1;
            probeRunIdRef.current = runId;

            const totalMedia = parsed.themes.reduce((sum, t) => sum + t.items.length, 0);

            if (parsed.configFile) {
                parseFolderConfigFile(parsed.configFile)
                    .then((config) => {
                        if (probeRunIdRef.current !== runId) return;
                        const nextSettings = { ...settingsRef.current, ...config.settings };
                        setSettings(nextSettings);
                        saveSettings(nextSettings);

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
            applyParsedLibrary(result.library);
        } catch (err) {
            if (err instanceof DOMException && err.name === 'SecurityError') {
                showToast('Direktzugriff hier blockiert – nutze „Ordner wählen“ oder die installierte App');
            } else {
                showToast('Ordner konnte nicht mit Schreibzugriff geöffnet werden');
            }
        }
    }, [applyParsedLibrary, showToast]);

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

    const handleStartOrApply = useCallback(
        (mode: 'start' | 'apply' | 'restart') => {
            const newSeq = buildSequence(themes, settingsRef.current);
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
                // Fresh start or explicit restart
                audio.preparePlaylist(settingsRef.current.audioShuffle, true);
                isPlayingRef.current = true;
                setIsPlaying(true);
                goToSlide(0, newSeq, true);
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
            };

            setPresets((prev) => {
                const next = [newPreset, ...prev.filter((p) => p.name.toLowerCase() !== name.toLowerCase())];
                savePresets(next);
                return next;
            });
            showToast(`Preset „${name}“ gespeichert`);
        },
        [showToast, themes]
    );

    const handleLoadPreset = useCallback(
        (preset: PresentationPreset) => {
            const nextSettings = { ...settingsRef.current, ...preset.settings };
            setSettings(nextSettings);
            saveSettings(nextSettings);

            if (preset.themeOverrides && themes.length > 0) {
                setThemes((prev) => applyThemeOverrides(prev, preset.themeOverrides));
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
            };
            exportPresetToJson(preset);
            showToast('Preset als JSON exportiert');
        },
        [showToast, themes]
    );

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const overrides = includeThemes ? extractThemeOverrides(themes) : undefined;
            const dirHandle = directoryHandleRef.current;

            if (dirHandle) {
                try {
                    const json = buildFolderConfigJson(
                        { ...settingsRef.current },
                        overrides,
                        rootFolderName || 'Ordner-Konfiguration'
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
                rootFolderName || 'Ordner-Konfiguration'
            );
            showToast('snapshow.json heruntergeladen');
        },
        [rootFolderName, showToast, themes]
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
                setSettings(nextSettings);
                saveSettings(nextSettings);

                if (imported.themeOverrides && themes.length > 0) {
                    setThemes((prev) => applyThemeOverrides(prev, imported.themeOverrides));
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
        handleJumpToTheme,
        handleNextSlide,
        handlePrevSlide,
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
                isPlaying={isPlaying}
                isMuted={isMuted}
                isBlackout={isBlackout}
                cursorHidden={cursorHidden && !setupOpen && !overviewOpen}
                onProgressChange={setProgressPct}
                onAdvanceSlide={handleAdvanceSlide}
                onPrevSlide={handlePrevSlide}
                onNextSlide={handleNextSlide}
                onToggleFullscreen={toggleFullscreen}
                onVideoError={() => showToast('Video konnte nicht abgespielt werden')}
            />

            {/* Subtle status feedback toast */}
            <div
                aria-live="polite"
                className={`fixed top-7 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full bg-[#141416]/88 border border-white/12 text-[#f4f4f5] text-sm font-medium backdrop-blur-xl z-[60] pointer-events-none transition-all duration-250 ${
                    toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2.5'
                }`}
            >
                {toastMsg}
            </div>

            {/* Floating Beamer control bar */}
            <ControlBar
                visible={isStarted && controlsVisible && !setupOpen && !overviewOpen}
                progressPct={progressPct}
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
                onToggleMute={toggleMute}
                onToggleBlackout={toggleBlackout}
                onOpenOverview={openOverview}
                onOpenSettings={openSetup}
                onToggleFullscreen={toggleFullscreen}
            />

            {/* Thumbnail & Chapter overview overlay (G) */}
            <OverviewOverlay
                open={overviewOpen}
                sequence={sequence}
                currentIndex={currentIndex}
                videoDurations={videoDurations}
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
                themes={themes}
                audioFiles={audioFiles}
                settings={settings}
                presets={presets}
                estimatedDurationSec={estimatedDurationSec}
                onTabChange={setActiveSetupTab}
                onClose={closeSetup}
                onFolderFilesSelected={handleFolderFilesSelected}
                onOpenWritableFolder={handleOpenWritableFolder}
                onFolderDropped={handleFolderDropped}
                onUpdateSettings={updateSettings}
                onToggleStripPrefix={handleToggleStripPrefix}
                onToggleThemeEnabled={handleToggleThemeEnabled}
                onRenameTheme={handleRenameTheme}
                onMoveTheme={handleMoveTheme}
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
