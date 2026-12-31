import { RefObject, useCallback, useRef, useState } from 'react';
import { SetupTab } from '@/components/SetupDialog';
import { Lang, getMessages } from '@/i18n';
import { PlayerSettings, SequenceSlide } from '@/types/player';
import { findPreservedSlideIndex } from '@/utils/sequenceBuilder';

interface UseOverlayFlowOptions {
    langRef: RefObject<Lang>;
    settingsRef: RefObject<PlayerSettings>;
    sequenceRef: RefObject<SequenceSlide[]>;
    currentIndexRef: RefObject<number>;
    isStartedRef: RefObject<boolean>;
    isPlayingRef: RefObject<boolean>;
    isBlackoutRef: RefObject<boolean>;
    hideControlsTimerRef: RefObject<number | null>;
    buildCurrentSequence: () => SequenceSlide[];
    setSequence: (seq: SequenceSlide[]) => void;
    setCurrentIndex: (idx: number) => void;
    setIsStarted: (started: boolean) => void;
    setIsPlaying: (playing: boolean) => void;
    setCursorHidden: (hidden: boolean) => void;
    setPlayingState: (nextPlaying: boolean, feedback?: boolean) => void;
    goToSlide: (idx: number, seqOverride?: SequenceSlide[], autoPlay?: boolean) => void;
    showControlsTemporarily: () => void;
    prepareAudioPlaylist: (shuffle: boolean, restart: boolean) => void;
    showToast: (msg: string) => void;
}

export function useOverlayFlow({
    langRef,
    settingsRef,
    sequenceRef,
    currentIndexRef,
    isStartedRef,
    isPlayingRef,
    isBlackoutRef,
    hideControlsTimerRef,
    buildCurrentSequence,
    setSequence,
    setCurrentIndex,
    setIsStarted,
    setIsPlaying,
    setCursorHidden,
    setPlayingState,
    goToSlide,
    showControlsTemporarily,
    prepareAudioPlaylist,
    showToast,
}: UseOverlayFlowOptions) {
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

    setupOpenRef.current = setupOpen;
    overviewOpenRef.current = overviewOpen;

    const resetOverlays = useCallback(() => {
        setOverviewOpen(false);
        overviewOpenRef.current = false;
        setTestPatternOpen(false);
    }, []);

    const showSetup = useCallback(() => {
        setSetupOpen(true);
        setupOpenRef.current = true;
    }, []);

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
            const previewSeq = buildCurrentSequence();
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
            buildCurrentSequence,
            currentIndexRef,
            isStartedRef,
            langRef,
            sequenceRef,
            setCurrentIndex,
            setCursorHidden,
            setSequence,
            showToast,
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

    const handleSelectOverviewSlide = useCallback(
        (idx: number) => {
            const fromSetup = returnToSetupAfterOverviewRef.current;
            returnToSetupAfterOverviewRef.current = false;
            setOpenedOverviewFromSetup(false);
            setOverviewInitialChapterId(null);
            setOverviewOpen(false);
            overviewOpenRef.current = false;

            if (fromSetup && !isStartedRef.current) {
                prepareAudioPlaylist(settingsRef.current.audioShuffle, true);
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
        },
        [
            goToSlide,
            isBlackoutRef,
            isPlayingRef,
            isStartedRef,
            prepareAudioPlaylist,
            setIsPlaying,
            setIsStarted,
            settingsRef,
            showControlsTemporarily,
        ]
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

    return {
        setupOpen,
        setupOpenRef,
        overviewOpen,
        overviewOpenRef,
        activeSetupTab,
        setActiveSetupTab,
        overviewInitialChapterId,
        openedOverviewFromSetup,
        testPatternOpen,
        setTestPatternOpen,
        resetOverlays,
        showSetup,
        openOverview,
        handleOpenOverviewFromSetup,
        closeOverview,
        handleSelectOverviewSlide,
        openSetup,
        closeSetup,
    };
}
