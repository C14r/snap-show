import { useEffect, useMemo, useRef } from 'react';
import { Lang } from '@/i18n';
import { MediaRotation, PlayerSettings, SequenceSlide } from '@/types/player';
import { getActiveTitleColors } from '@/utils/designPresets';
import {
    PRESENTER_CHANNEL_NAME,
    PresenterCommand,
    PresenterMessage,
    PresenterNotice,
    PresenterOutlinePayload,
    PresenterSnapshot,
    buildPresenterOutline,
    buildPresenterSlidePreview,
    isPresenterChannelSupported,
} from '@/utils/presenterChannel';

interface UsePresenterHostOptions {
    lang: Lang;
    settings: PlayerSettings;
    sequence: SequenceSlide[];
    currentIndex: number;
    mediaRotations: Record<string, MediaRotation>;
    mediaDates: Record<string, string>;
    mediaCaptions: Record<string, string>;
    favoriteKeySet: Set<string>;
    presenterNotes: Record<string, string>;
    isStarted: boolean;
    isPlaying: boolean;
    isStandby: boolean;
    showEnded: boolean;
    isBlackout: boolean;
    currentTrackName: string;
    trackPositionLabel: string;
    hasAudio: boolean;
    hasMultipleTracks: boolean;
    isMuted: boolean;
    overviewOpen: boolean;
    testPatternOpen: boolean;
    setupOpen: boolean;
    isFullscreen: boolean;
    notice: PresenterNotice | null;
    progressPct: number;
    overallProgressPct: number;
    overallProgressLabel: string;
    onCommand: (command: PresenterCommand) => void;
}

export function usePresenterHost({
    lang,
    settings,
    sequence,
    currentIndex,
    mediaRotations,
    mediaDates,
    mediaCaptions,
    favoriteKeySet,
    presenterNotes,
    isStarted,
    isPlaying,
    isStandby,
    showEnded,
    isBlackout,
    currentTrackName,
    trackPositionLabel,
    hasAudio,
    hasMultipleTracks,
    isMuted,
    overviewOpen,
    testPatternOpen,
    setupOpen,
    isFullscreen,
    notice,
    progressPct,
    overallProgressPct,
    overallProgressLabel,
    onCommand,
}: UsePresenterHostOptions) {
    const channelRef = useRef<BroadcastChannel | null>(null);
    const onCommandRef = useRef(onCommand);
    const lastProgressSentRef = useRef<number>(0);
    const presenterConnectedRef = useRef<boolean>(false);

    onCommandRef.current = onCommand;

    const currentSlide =
        currentIndex >= 0 && currentIndex < sequence.length ? sequence[currentIndex] : null;
    const rawNextSlide = useMemo(() => {
        if (!sequence.length || currentIndex < 0) return null;
        const nextIdx = currentIndex + 1;
        if (nextIdx >= sequence.length) {
            return settings.showLoop && sequence.length > 1 ? sequence[0] : null;
        }
        return sequence[nextIdx];
    }, [sequence, currentIndex, settings.showLoop]);

    const slideCounterLabel =
        sequence.length > 0 && currentIndex >= 0 ? `${currentIndex + 1} / ${sequence.length}` : '';

    const titleColors = getActiveTitleColors(settings);

    const currentSlidePreview = useMemo(
        () => buildPresenterSlidePreview(currentSlide, mediaRotations, mediaDates, mediaCaptions),
        [currentSlide, mediaRotations, mediaDates, mediaCaptions]
    );
    const nextSlidePreview = useMemo(
        () => buildPresenterSlidePreview(rawNextSlide, mediaRotations, mediaDates, mediaCaptions),
        [rawNextSlide, mediaRotations, mediaDates, mediaCaptions]
    );

    const canCurateCurrent = Boolean(
        !isBlackout &&
            currentSlide &&
            (currentSlide.type === 'image' || currentSlide.type === 'video')
    );
    const canFavoriteCurrent = Boolean(
        !isBlackout && currentSlide && currentSlide.type === 'image'
    );
    const isCurrentFavorite = Boolean(
        currentSlide &&
            currentSlide.type === 'image' &&
            favoriteKeySet.has(currentSlide.slideKey)
    );

    const snapshot: PresenterSnapshot = useMemo(
        () => ({
            lang,
            isStarted,
            isPlaying,
            isStandby,
            showEnded,
            isBlackout,
            showLoop: settings.showLoop,
            currentIndex,
            totalSlides: sequence.length,
            progressPct,
            overallProgressPct,
            overallProgressLabel,
            slideCounterLabel,
            currentSlide: currentSlidePreview,
            nextSlide: nextSlidePreview,
            isCurrentFavorite,
            canFavoriteCurrent,
            canCurateCurrent,
            currentTrackName,
            trackPositionLabel,
            hasAudio,
            hasMultipleTracks,
            isMuted,
            volume: settings.volume,
            overviewOpen,
            testPatternOpen,
            setupOpen,
            isFullscreen,
            titleStyle: settings.titleStyle,
            titleFont: settings.titleFont,
            titleColors,
            routeMapShowDistance: settings.routeMapShowDistance,
            notice,
            updatedAt: Date.now(),
        }),
        [
            lang,
            isStarted,
            isPlaying,
            isStandby,
            showEnded,
            isBlackout,
            settings.showLoop,
            settings.volume,
            settings.titleStyle,
            settings.titleFont,
            settings.routeMapShowDistance,
            currentIndex,
            sequence.length,
            progressPct,
            overallProgressPct,
            overallProgressLabel,
            slideCounterLabel,
            currentSlidePreview,
            nextSlidePreview,
            isCurrentFavorite,
            canFavoriteCurrent,
            canCurateCurrent,
            currentTrackName,
            trackPositionLabel,
            hasAudio,
            hasMultipleTracks,
            isMuted,
            overviewOpen,
            testPatternOpen,
            setupOpen,
            isFullscreen,
            titleColors,
            notice,
        ]
    );

    const outlinePayload: PresenterOutlinePayload = useMemo(() => {
        const { outlineSlides, chapters } = buildPresenterOutline(
            sequence,
            mediaRotations,
            favoriteKeySet,
            presenterNotes
        );
        return {
            outlineSlides,
            chapters,
            presenterNotes,
            mediaCaptions,
            updatedAt: Date.now(),
        };
    }, [sequence, mediaRotations, favoriteKeySet, presenterNotes, mediaCaptions]);

    const snapshotRef = useRef<PresenterSnapshot>(snapshot);
    snapshotRef.current = snapshot;
    const outlineRef = useRef<PresenterOutlinePayload>(outlinePayload);
    outlineRef.current = outlinePayload;

    // Create channel once and respond immediately to requests/commands
    useEffect(() => {
        if (!isPresenterChannelSupported()) return;

        const channel = new BroadcastChannel(PRESENTER_CHANNEL_NAME);
        channelRef.current = channel;

        const postState = () => {
            try {
                const msg: PresenterMessage = {
                    type: 'STATE',
                    payload: { ...snapshotRef.current, updatedAt: Date.now() },
                };
                channel.postMessage(msg);
            } catch {
                // Ignore closed channel errors
            }
        };

        const postOutline = () => {
            try {
                const msg: PresenterMessage = {
                    type: 'OUTLINE',
                    payload: { ...outlineRef.current, updatedAt: Date.now() },
                };
                channel.postMessage(msg);
            } catch {
                // Ignore closed channel errors
            }
        };

        const handleMessage = (event: MessageEvent<PresenterMessage>) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'REQUEST_STATE') {
                presenterConnectedRef.current = true;
                postState();
                postOutline();
            } else if (data.type === 'CLIENT_BYE') {
                presenterConnectedRef.current = false;
            } else if (data.type === 'COMMAND' && data.command) {
                presenterConnectedRef.current = true;
                onCommandRef.current(data.command);
            }
        };

        const handleBeforeUnload = () => {
            try {
                const msg: PresenterMessage = { type: 'DISCONNECT' };
                channel.postMessage(msg);
            } catch {
                // Ignore closed channel errors
            }
        };

        channel.addEventListener('message', handleMessage);
        window.addEventListener('beforeunload', handleBeforeUnload);
        postState();
        postOutline();

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            channel.removeEventListener('message', handleMessage);
            handleBeforeUnload();
            channel.close();
            channelRef.current = null;
        };
    }, []);

    // Broadcast structural state changes immediately (slide, status, audio, overlays, design, notice)
    const structuralKey = [
        snapshot.lang,
        snapshot.isStarted ? 1 : 0,
        snapshot.isPlaying ? 1 : 0,
        snapshot.isStandby ? 1 : 0,
        snapshot.showEnded ? 1 : 0,
        snapshot.isBlackout ? 1 : 0,
        snapshot.showLoop ? 1 : 0,
        snapshot.currentIndex,
        snapshot.totalSlides,
        snapshot.slideCounterLabel,
        snapshot.currentSlide?.slideKey ?? '',
        snapshot.currentSlide?.rotation ?? 0,
        snapshot.currentSlide?.exifDate ?? '',
        snapshot.currentSlide?.caption ?? '',
        snapshot.nextSlide?.slideKey ?? '',
        snapshot.nextSlide?.rotation ?? 0,
        snapshot.isCurrentFavorite ? 1 : 0,
        snapshot.canFavoriteCurrent ? 1 : 0,
        snapshot.canCurateCurrent ? 1 : 0,
        snapshot.currentTrackName,
        snapshot.trackPositionLabel,
        snapshot.hasAudio ? 1 : 0,
        snapshot.hasMultipleTracks ? 1 : 0,
        snapshot.isMuted ? 1 : 0,
        snapshot.volume,
        snapshot.overviewOpen ? 1 : 0,
        snapshot.testPatternOpen ? 1 : 0,
        snapshot.setupOpen ? 1 : 0,
        snapshot.isFullscreen ? 1 : 0,
        snapshot.titleStyle,
        snapshot.titleFont,
        snapshot.titleColors.accentColor,
        snapshot.titleColors.textColor,
        snapshot.routeMapShowDistance ? 1 : 0,
        snapshot.notice?.id ?? 0,
    ].join('|');

    useEffect(() => {
        const channel = channelRef.current;
        if (!channel) return;
        lastProgressSentRef.current = Date.now();
        try {
            const msg: PresenterMessage = { type: 'STATE', payload: snapshotRef.current };
            channel.postMessage(msg);
        } catch {
            // Ignore closed channel errors
        }
    }, [structuralKey]);

    // Broadcast outline & notes separately whenever sequence, favorites, rotations, or notes change
    useEffect(() => {
        const channel = channelRef.current;
        if (!channel) return;
        try {
            const msg: PresenterMessage = { type: 'OUTLINE', payload: outlineRef.current };
            channel.postMessage(msg);
        } catch {
            // Ignore closed channel errors
        }
    }, [outlinePayload]);

    // Throttle frequent progress bar updates (~350ms) and skip when no presenter tab is connected
    useEffect(() => {
        const channel = channelRef.current;
        if (!channel || !isStarted || !presenterConnectedRef.current) return;
        const now = Date.now();
        if (now - lastProgressSentRef.current < 350 && progressPct < 99.9 && progressPct > 0.1) {
            return;
        }
        lastProgressSentRef.current = now;
        try {
            const msg: PresenterMessage = { type: 'STATE', payload: snapshotRef.current };
            channel.postMessage(msg);
        } catch {
            // Ignore closed channel errors
        }
    }, [isStarted, progressPct, overallProgressPct, overallProgressLabel]);

    return {
        isPresenterConnected: () => presenterConnectedRef.current,
    };
}
