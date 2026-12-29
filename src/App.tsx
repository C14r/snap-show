/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlBar } from '@/components/ControlBar';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { OverviewOverlay } from '@/components/OverviewOverlay';
import { SetupDialog, SetupTab } from '@/components/SetupDialog';
import { Stage } from '@/components/Stage';
import { TestPatternOverlay } from '@/components/TestPatternOverlay';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { useHotkeys } from '@/hooks/useHotkeys';
import { useMediaCheck } from '@/hooks/useMediaCheck';
import { useMediaLibrary } from '@/hooks/useMediaLibrary';
import { usePlaybackEngine } from '@/hooks/usePlaybackEngine';
import { usePresenterHost } from '@/hooks/usePresenterHost';
import { useToast } from '@/hooks/useToast';
import { useWakeLock } from '@/hooks/useWakeLock';
import {
    DEFAULT_INTRO_SUBTITLES,
    DEFAULT_INTRO_TITLES,
    DEFAULT_OUTRO_SUBTITLES,
    DEFAULT_OUTRO_TITLES,
    Lang,
    getDefaultIntroOutro,
    getMessages,
    translatePresetName,
    useI18n,
} from '@/i18n';
import {
    DEFAULT_TITLE_STYLE_COLORS,
    MediaDesignPreset,
    PlayerSettings,
    TitleDesignPreset,
} from '@/types/player';
import {
    applyMediaPresetToSettings,
    applyTitlePresetToSettings,
    getActiveTitleColors,
} from '@/utils/designPresets';
import {
    buildSequence,
    estimateTotalDurationSec,
    findPreservedSlideIndex,
} from '@/utils/mediaLoader';
import { loadSettings, saveSettings } from '@/utils/storage';
import {
    PresenterCommand,
    getScreenExtendedState,
    openPresenterTab,
} from '@/utils/presenterChannel';

export default function App() {
    const { lang, fmt } = useI18n();
    const langRef = useRef<Lang>(lang);
    const prevLangRef = useRef<Lang>(lang);
    langRef.current = lang;

    const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
    const settingsRef = useRef<PlayerSettings>(settings);
    settingsRef.current = settings;

    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [overviewOpen, setOverviewOpen] = useState<boolean>(false);
    const [overviewInitialChapterId, setOverviewInitialChapterId] = useState<string | null>(null);
    const [openedOverviewFromSetup, setOpenedOverviewFromSetup] = useState<boolean>(false);
    const [testPatternOpen, setTestPatternOpen] = useState<boolean>(false);
    const [setupOpen, setSetupOpen] = useState<boolean>(true);
    const [activeSetupTab, setActiveSetupTab] = useState<SetupTab>('media');

    const setupOpenRef = useRef(setupOpen);
    const overviewOpenRef = useRef(overviewOpen);
    const wasPlayingBeforeOverviewRef = useRef<boolean>(false);
    const returnToSetupAfterOverviewRef = useRef<boolean>(false);
    const resetPlaybackRef = useRef<() => void>(() => {});
    const resetMediaCheckRef = useRef<() => void>(() => {});
    const isPresenterConnectedRef = useRef<() => boolean>(() => false);

    setupOpenRef.current = setupOpen;
    overviewOpenRef.current = overviewOpen;

    const { toastMsg, toastVisible, showToast } = useToast();
    const audio = useAudioEngine({ settings, isMuted });

    const handleLibraryReset = useCallback(() => {
        resetPlaybackRef.current();
        resetMediaCheckRef.current();
        setOverviewOpen(false);
        overviewOpenRef.current = false;
        setTestPatternOpen(false);
    }, []);

    const handleShowSetup = useCallback(() => {
        setSetupOpen(true);
        setupOpenRef.current = true;
    }, []);

    const library = useMediaLibrary({
        settings,
        settingsRef,
        setSettings,
        langRef,
        fmt,
        showToast,
        onAudioTracksLoaded: audio.setTracks,
        onLibraryReset: handleLibraryReset,
    });

    const mediaCheck = useMediaCheck({
        themes: library.themes,
        hiddenKeySet: library.hiddenKeySet,
    });
    resetMediaCheckRef.current = mediaCheck.reset;

    const playback = usePlaybackEngine({
        settings,
        settingsRef,
        lang,
        langRef,
        audio,
        videoDurations: library.videoDurations,
        themesRef: library.themesRef,
        hiddenMediaKeysRef: library.hiddenMediaKeysRef,
        favoriteMediaKeysRef: library.favoriteMediaKeysRef,
        chapterMediaOrdersRef: library.chapterMediaOrdersRef,
        mediaTimestampsRef: library.mediaTimestampsRef,
        setupOpenRef,
        overviewOpenRef,
        showToast,
        onShowSetup: handleShowSetup,
    });

    resetPlaybackRef.current = playback.resetPlaybackState;

    const {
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
        rebuildSequencePreservingCurrent,
        handleStartOrApply,
        hideCurrentSlideWithSequence,
    } = playback;

    const {
        supportsDirectoryPicker,
        rootFolderName,
        folderConfigStatus,
        hasWritableFolder,
        lastSavedFolder,
        zipProgress,
        themes,
        hiddenMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        audioFiles,
        videoDurations,
        mediaDates,
        hiddenKeySet,
        favoriteKeySet,
        themesRef,
        hiddenMediaKeysRef,
        favoriteMediaKeysRef,
        chapterMediaOrdersRef,
        mediaTimestampsRef,
        setHiddenMediaKeys,
        setFavoriteMediaKeys,
        setChapterMediaOrders,
        handleFolderFilesSelected,
        handleZipFileSelected,
        handleOpenWritableFolder,
        handleReopenLastFolder,
        handleFolderDropped,
        handleToggleStripPrefix,
        handleToggleThemeEnabled,
        handleRenameTheme,
        handleMoveTheme,
        handleUnhideMediaKey,
        handleUnhideAllMedia,
        handleRotateMediaKey,
        handleExportZip,
        handleExportFolderConfig,
        handleImportFolderConfigFile,
        syncLibraryForLanguage,
    } = library;

    useWakeLock(isStarted && !setupOpen && settings.wakeLockEnabled);

    const estimatedDurationSec = useMemo(
        () => estimateTotalDurationSec(themes, settings, videoDurations, hiddenKeySet, favoriteKeySet),
        [themes, settings, videoDurations, hiddenKeySet, favoriteKeySet]
    );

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

    // Sync untouched defaults, general chapter title, EXIF date format, and active sequence when language changes
    useEffect(() => {
        if (prevLangRef.current === lang) return;
        prevLangRef.current = lang;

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

        syncLibraryForLanguage(lang);

        if (isStartedRef.current || overviewOpenRef.current) {
            rebuildSequencePreservingCurrent(
                favoriteMediaKeysRef.current,
                chapterMediaOrdersRef.current
            );
        }
    }, [
        chapterMediaOrdersRef,
        favoriteMediaKeysRef,
        isStartedRef,
        lang,
        rebuildSequencePreservingCurrent,
        syncLibraryForLanguage,
    ]);

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            const t = getMessages(langRef.current).toasts;
            showToast(next ? t.soundOff : t.soundOn);
            return next;
        });
        showControlsTemporarily();
    }, [showControlsTemporarily, showToast]);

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
    }, [hideControlsTimerRef, isPlayingRef, isStartedRef, setCursorHidden, setPlayingState]);

    const handleOpenOverviewFromSetup = useCallback(
        (chapterId?: string) => {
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
        },
        [
            chapterMediaOrdersRef,
            currentIndexRef,
            favoriteMediaKeysRef,
            hiddenMediaKeysRef,
            isStartedRef,
            mediaTimestampsRef,
            sequenceRef,
            setCurrentIndex,
            setCursorHidden,
            setSequence,
            showToast,
            shuffleSeedRef,
            themesRef,
        ]
    );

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
        [isBlackoutRef, setPlayingState, showControlsTemporarily]
    );

    const openSetup = useCallback(() => {
        if (overviewOpenRef.current) {
            setOverviewOpen(false);
            overviewOpenRef.current = false;
        }
        setSetupOpen(true);
        setupOpenRef.current = true;
        setCursorHidden(false);
        if (hideControlsTimerRef.current !== null) {
            window.clearTimeout(hideControlsTimerRef.current);
        }
    }, [hideControlsTimerRef, setCursorHidden]);

    const closeSetup = useCallback(() => {
        if (!isStartedRef.current) return;
        setSetupOpen(false);
        setupOpenRef.current = false;
        showControlsTemporarily();
    }, [isStartedRef, showControlsTemporarily]);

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

    const handleHideCurrentSlide = useCallback(() => {
        const active = sequenceRef.current[currentIndexRef.current];
        if (!active || (active.type !== 'image' && active.type !== 'video')) return;

        const nextHiddenList = Array.from(new Set([...hiddenMediaKeysRef.current, active.slideKey]));
        hiddenMediaKeysRef.current = nextHiddenList;
        setHiddenMediaKeys(nextHiddenList);
        hideCurrentSlideWithSequence(nextHiddenList, active.name ?? '');
    }, [currentIndexRef, hiddenMediaKeysRef, hideCurrentSlideWithSequence, sequenceRef, setHiddenMediaKeys]);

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
        [
            chapterMediaOrdersRef,
            favoriteMediaKeysRef,
            isStartedRef,
            rebuildSequencePreservingCurrent,
            setFavoriteMediaKeys,
            showToast,
        ]
    );

    const handleToggleFavoriteCurrent = useCallback(() => {
        const active = sequenceRef.current[currentIndexRef.current];
        if (!active || active.type !== 'image') return;
        handleToggleFavoriteKey(active.slideKey);
        showControlsTemporarily();
    }, [currentIndexRef, handleToggleFavoriteKey, sequenceRef, showControlsTemporarily]);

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
        [chapterMediaOrdersRef, favoriteMediaKeysRef, rebuildSequencePreservingCurrent, setChapterMediaOrders]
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
        [chapterMediaOrdersRef, favoriteMediaKeysRef, rebuildSequencePreservingCurrent, setChapterMediaOrders, showToast]
    );

    const handleRotateCurrentSlide = useCallback(
        (delta: 90 | -90 = 90) => {
            const active = sequenceRef.current[currentIndexRef.current];
            if (!active || (active.type !== 'image' && active.type !== 'video')) return;
            handleRotateMediaKey(active.slideKey, delta);
            showControlsTemporarily();
        },
        [currentIndexRef, handleRotateMediaKey, sequenceRef, showControlsTemporarily]
    );

    const handlePresenterCommand = useCallback(
        (command: PresenterCommand) => {
            if (!isStartedRef.current) return;
            switch (command) {
                case 'togglePlay':
                    if (isBlackoutRef.current) {
                        toggleBlackout();
                    } else if (showEnded) {
                        handleStartOrApply('restart');
                    } else {
                        setPlayingState(!isPlayingRef.current, true);
                        showControlsTemporarily();
                    }
                    break;
                case 'prev':
                    handlePrevSlide();
                    break;
                case 'next':
                    handleNextSlide();
                    break;
                case 'toggleBlackout':
                    toggleBlackout();
                    break;
                case 'restart':
                    handleStartOrApply('restart');
                    break;
            }
        },
        [
            handleNextSlide,
            handlePrevSlide,
            handleStartOrApply,
            isBlackoutRef,
            isPlayingRef,
            isStartedRef,
            setPlayingState,
            showControlsTemporarily,
            showEnded,
            toggleBlackout,
        ]
    );

    const presenterHost = usePresenterHost({
        lang,
        settings,
        sequence,
        currentIndex,
        mediaRotations,
        mediaDates,
        isStarted,
        isPlaying,
        isStandby,
        showEnded,
        isBlackout,
        progressPct,
        overallProgressPct: overallProgress.pct,
        overallProgressLabel: overallProgress.label,
        onCommand: handlePresenterCommand,
    });
    isPresenterConnectedRef.current = presenterHost.isPresenterConnected;

    const handleStartOrApplyWithPresenter = useCallback(
        (mode: 'start' | 'apply' | 'restart') => {
            if (
                mode === 'start' &&
                settingsRef.current.autoOpenPresenterOnExtended &&
                getScreenExtendedState() === true &&
                !isPresenterConnectedRef.current()
            ) {
                openPresenterTab();
            }
            handleStartOrApply(mode);
        },
        [handleStartOrApply]
    );

    useHotkeys({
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
    });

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
                    Boolean(
                        currentSlide &&
                            currentSlide.type === 'image' &&
                            favoriteKeySet.has(currentSlide.slideKey)
                    )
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
                mediaCheck={mediaCheck}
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
                onStartOrApply={handleStartOrApplyWithPresenter}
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
