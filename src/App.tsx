/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlBar } from '@/components/ControlBar';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { OverviewOverlay } from '@/components/OverviewOverlay';
import { SetupDialog } from '@/components/SetupDialog';
import { Stage } from '@/components/Stage';
import { TestPatternOverlay } from '@/components/TestPatternOverlay';
import { Toast } from '@/components/Toast';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { useHotkeys } from '@/hooks/useHotkeys';
import { useMediaCheck } from '@/hooks/useMediaCheck';
import { useMediaLibrary } from '@/hooks/useMediaLibrary';
import { useOverlayFlow } from '@/hooks/useOverlayFlow';
import { usePlaybackEngine } from '@/hooks/usePlaybackEngine';
import { usePlayerSettings } from '@/hooks/usePlayerSettings';
import { usePresenterHost } from '@/hooks/usePresenterHost';
import { useToast } from '@/hooks/useToast';
import { useWakeLock } from '@/hooks/useWakeLock';
import { Lang, getMessages, useI18n } from '@/i18n';
import { computeChapterLocations } from '@/utils/geoUtils';
import { calculateFittedSlideDuration } from '@/utils/musicFit';
import { estimateTotalDurationSec } from '@/utils/sequenceBuilder';
import { setThumbPrewarmPaused } from '@/utils/thumbCache';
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

    const [isMuted, setIsMuted] = useState<boolean>(false);

    const resetPlaybackRef = useRef<() => void>(() => {});
    const resetMediaCheckRef = useRef<() => void>(() => {});
    const resetOverlaysRef = useRef<() => void>(() => {});
    const showSetupRef = useRef<() => void>(() => {});
    const closeSetupRef = useRef<() => void>(() => {});
    const setupOpenRef = useRef<boolean>(true);
    const overviewOpenRef = useRef<boolean>(false);
    const isPresenterConnectedRef = useRef<() => boolean>(() => false);

    const { toastMsg, toastVisible, showToast } = useToast();

    const {
        settings,
        settingsRef,
        commitSettings,
        updateSettings,
        syncDefaultTitlesForLanguage,
        handleSelectTitlePreset,
        handleUpdateActiveTitleColors,
        handleResetActiveTitleColors,
        handleSelectMediaPreset,
    } = usePlayerSettings({ langRef, fmt, showToast });

    const audio = useAudioEngine({ settings, isMuted });

    const handleLibraryReset = useCallback(() => {
        resetPlaybackRef.current();
        resetMediaCheckRef.current();
        resetOverlaysRef.current();
    }, []);

    const handleShowSetup = useCallback(() => {
        showSetupRef.current();
    }, []);

    const handleCloseSetup = useCallback(() => {
        closeSetupRef.current();
    }, []);

    const library = useMediaLibrary({
        settings,
        settingsRef,
        commitSettings,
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
        mediaCoordsRef: library.mediaCoordsRef,
        setupOpenRef,
        overviewOpenRef,
        showToast,
        onShowSetup: handleShowSetup,
        onCloseSetup: handleCloseSetup,
    });
    resetPlaybackRef.current = playback.resetPlaybackState;

    const overlays = useOverlayFlow({
        langRef,
        settingsRef,
        sequenceRef: playback.sequenceRef,
        currentIndexRef: playback.currentIndexRef,
        isStartedRef: playback.isStartedRef,
        isPlayingRef: playback.isPlayingRef,
        isBlackoutRef: playback.isBlackoutRef,
        hideControlsTimerRef: playback.hideControlsTimerRef,
        buildCurrentSequence: playback.buildCurrentSequence,
        setSequence: playback.setSequence,
        setCurrentIndex: playback.setCurrentIndex,
        setIsStarted: playback.setIsStarted,
        setIsPlaying: playback.setIsPlaying,
        setCursorHidden: playback.setCursorHidden,
        setPlayingState: playback.setPlayingState,
        goToSlide: playback.goToSlide,
        showControlsTemporarily: playback.showControlsTemporarily,
        prepareAudioPlaylist: audio.preparePlaylist,
        showToast,
    });

    // Keep bridge refs synced with overlay flow state
    setupOpenRef.current = overlays.setupOpen;
    overviewOpenRef.current = overlays.overviewOpen;
    resetOverlaysRef.current = overlays.resetOverlays;
    showSetupRef.current = overlays.showSetup;
    closeSetupRef.current = overlays.closeSetup;

    const {
        sequence,
        currentIndex,
        currentIndexRef,
        sequenceRef,
        transitionNonce,
        isStarted,
        isStartedRef,
        isPlaying,
        isPlayingRef,
        isStandby,
        showEnded,
        isBlackout,
        isBlackoutRef,
        controlsVisible,
        cursorHidden,
        isFullscreen,
        progressPct,
        setProgressPct,
        currentSlide,
        upcomingSlides,
        overallProgress,
        showControlsTemporarily,
        handleToggleControls,
        handleControlsMenuOpenChange,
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
        totalAudioDurationSec,
        mediaDates,
        mediaCoords,
        hiddenKeySet,
        favoriteKeySet,
        hiddenMediaKeysRef,
        favoriteMediaKeysRef,
        chapterMediaOrdersRef,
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

    useWakeLock(isStarted && !overlays.setupOpen && settings.wakeLockEnabled);

    // Pause idle background thumbnail generation while playback, overview, or media check is busy
    useEffect(() => {
        setThumbPrewarmPaused(isPlaying || overlays.overviewOpen || mediaCheck.status === 'running');
    }, [isPlaying, overlays.overviewOpen, mediaCheck.status]);

    const gpsStats = useMemo(() => {
        const summary = computeChapterLocations(themes, mediaCoords, hiddenKeySet);
        return {
            chaptersWithGps: summary.chaptersWithGps,
            totalActiveChapters: summary.totalActiveChapters,
        };
    }, [themes, mediaCoords, hiddenKeySet]);

    const estimatedDurationSec = useMemo(
        () =>
            estimateTotalDurationSec(
                themes,
                settings,
                videoDurations,
                hiddenKeySet,
                favoriteKeySet,
                mediaCoords
            ),
        [themes, settings, videoDurations, hiddenKeySet, favoriteKeySet, mediaCoords]
    );

    const handleFitDurationToMusic = useCallback(() => {
        const t = getMessages(langRef.current).toasts;
        const result = calculateFittedSlideDuration({
            themes,
            settings: settingsRef.current,
            videoDurations,
            totalAudioDurationSec,
            hiddenKeys: hiddenKeySet,
            favoriteKeys: favoriteKeySet,
            mediaCoords,
        });
        if (result.status === 'noAudio') {
            showToast(t.musicFitNoAudio);
            return;
        }
        if (result.status === 'noPhotos') {
            showToast(t.musicFitNoPhotos);
            return;
        }
        if (result.status === 'tooShort') {
            showToast(t.musicFitTooShort);
            return;
        }
        updateSettings({ slideDuration: result.slideDurationSec });
        const formatted = result.slideDurationSec.toFixed(1).replace('.', langRef.current === 'de' ? ',' : '.');
        if (result.clamped === 'min') {
            showToast(fmt(t.musicFitClampedMin, { value: formatted }));
        } else if (result.clamped === 'max') {
            showToast(fmt(t.musicFitClampedMax, { value: formatted }));
        } else {
            showToast(fmt(t.musicFitApplied, { value: formatted }));
        }
    }, [
        favoriteKeySet,
        fmt,
        hiddenKeySet,
        mediaCoords,
        settingsRef,
        showToast,
        themes,
        totalAudioDurationSec,
        updateSettings,
        videoDurations,
    ]);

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

        syncDefaultTitlesForLanguage(lang);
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
        syncDefaultTitlesForLanguage,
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
                    handleTogglePlay();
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
            handleTogglePlay,
            isStartedRef,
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
        [handleStartOrApply, settingsRef]
    );

    useHotkeys({
        isStartedRef,
        setupOpenRef,
        overviewOpenRef,
        isBlackoutRef,
        isPlayingRef,
        settingsRef,
        openSetup: overlays.openSetup,
        closeSetup: overlays.closeSetup,
        openOverview: overlays.openOverview,
        closeOverview: overlays.closeOverview,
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

    const handlePrevTheme = useCallback(() => handleJumpToTheme(-1), [handleJumpToTheme]);
    const handleNextTheme = useCallback(() => handleJumpToTheme(1), [handleJumpToTheme]);
    const handleRotateCurrentCw = useCallback(
        () => handleRotateCurrentSlide(90),
        [handleRotateCurrentSlide]
    );
    const handleVolumeChange = useCallback(
        (volume: number) => updateSettings({ volume }),
        [updateSettings]
    );
    const handleStartStandby = useCallback(() => {
        setPlayingState(true, true);
        showControlsTemporarily();
    }, [setPlayingState, showControlsTemporarily]);
    const handleRestartShow = useCallback(() => handleStartOrApply('restart'), [handleStartOrApply]);
    const handleVideoError = useCallback(
        () => showToast(getMessages(langRef.current).toasts.videoError),
        [showToast]
    );
    const handleOpenTestPattern = useCallback(
        () => overlays.setTestPatternOpen(true),
        [overlays.setTestPatternOpen]
    );
    const handleCloseTestPattern = useCallback(
        () => overlays.setTestPatternOpen(false),
        [overlays.setTestPatternOpen]
    );
    const handleCloseOverview = useCallback(() => overlays.closeOverview(true), [overlays.closeOverview]);
    const handleRotateKeyCw = useCallback(
        (slideKey: string) => handleRotateMediaKey(slideKey, 90),
        [handleRotateMediaKey]
    );

    const overlaysVisible = !overlays.setupOpen && !overlays.overviewOpen;

    return (
        <div className="w-screen h-screen bg-[#09090b] text-[#f4f4f5] overflow-hidden relative">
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
                controlsVisible={isStarted && controlsVisible && overlaysVisible}
                cursorHidden={cursorHidden && overlaysVisible}
                onProgressChange={setProgressPct}
                onAdvanceSlide={handleAdvanceSlide}
                onPrevSlide={handlePrevSlide}
                onNextSlide={handleNextSlide}
                onToggleControls={handleToggleControls}
                onShowControls={showControlsTemporarily}
                onStartStandby={handleStartStandby}
                onRestartShow={handleRestartShow}
                onToggleFullscreen={toggleFullscreen}
                onVideoError={handleVideoError}
            />

            <Toast message={toastMsg} visible={toastVisible} />

            <ControlBar
                visible={isStarted && controlsVisible && overlaysVisible}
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
                isCurrentFavorite={Boolean(
                    currentSlide &&
                        currentSlide.type === 'image' &&
                        favoriteKeySet.has(currentSlide.slideKey)
                )}
                isBlackout={isBlackout}
                isFullscreen={isFullscreen}
                onPrevTheme={handlePrevTheme}
                onPrev={handlePrevSlide}
                onTogglePlay={handleTogglePlay}
                onNext={handleNextSlide}
                onNextTheme={handleNextTheme}
                onSkipTrack={handleSkipTrack}
                onRotateCurrentSlide={handleRotateCurrentCw}
                onToggleFavoriteCurrent={handleToggleFavoriteCurrent}
                onHideCurrentSlide={handleHideCurrentSlide}
                onToggleMute={toggleMute}
                onVolumeChange={handleVolumeChange}
                onToggleBlackout={toggleBlackout}
                onOpenOverview={overlays.openOverview}
                onOpenSettings={overlays.openSetup}
                onToggleFullscreen={toggleFullscreen}
                onMenuOpenChange={handleControlsMenuOpenChange}
            />

            <OverviewOverlay
                open={overlays.overviewOpen}
                sequence={sequence}
                currentIndex={currentIndex}
                initialChapterId={overlays.overviewInitialChapterId}
                openedFromSetup={overlays.openedOverviewFromSetup}
                videoDurations={videoDurations}
                mediaRotations={mediaRotations}
                favoriteMediaKeys={favoriteKeySet}
                chapterMediaOrders={chapterMediaOrders}
                slideShuffle={settings.slideShuffle}
                captionStripPrefix={settings.captionStripPrefix}
                onSelectSlide={overlays.handleSelectOverviewSlide}
                onRotateMediaKey={handleRotateKeyCw}
                onToggleFavoriteKey={handleToggleFavoriteKey}
                onReorderChapterMedia={handleReorderChapterMedia}
                onResetChapterOrder={handleResetChapterOrder}
                onClose={handleCloseOverview}
            />

            <SetupDialog
                open={overlays.setupOpen}
                activeTab={overlays.activeSetupTab}
                isStarted={isStarted}
                rootFolderName={rootFolderName}
                folderConfigStatus={folderConfigStatus}
                supportsDirectoryPicker={supportsDirectoryPicker}
                hasWritableFolder={hasWritableFolder}
                lastSavedFolderName={lastSavedFolder?.name ?? null}
                themes={themes}
                hiddenMediaKeys={hiddenMediaKeys}
                audioFiles={audioFiles}
                totalAudioDurationSec={totalAudioDurationSec}
                gpsStats={gpsStats}
                settings={settings}
                zipProgress={zipProgress}
                mediaCheck={mediaCheck}
                estimatedDurationSec={estimatedDurationSec}
                onTabChange={overlays.setActiveSetupTab}
                onClose={overlays.closeSetup}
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
                onOpenTestPattern={handleOpenTestPattern}
                onOpenOverview={overlays.handleOpenOverviewFromSetup}
                onStartOrApply={handleStartOrApplyWithPresenter}
                onExportZip={handleExportZip}
                onExportFolderConfig={handleExportFolderConfig}
                onImportFolderConfigFile={handleImportFolderConfigFile}
                onFitDurationToMusic={handleFitDurationToMusic}
            />

            <TestPatternOverlay
                open={overlays.testPatternOpen}
                safeAreaPct={settings.safeAreaPct}
                brightnessPct={settings.brightnessPct}
                contrastPct={settings.contrastPct}
                onClose={handleCloseTestPattern}
            />

            <OfflineIndicator />
        </div>
    );
}
