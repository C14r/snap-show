import { useEffect, useMemo, useRef } from 'react';
import { Lang } from '@/i18n';
import { MediaRotation, PlayerSettings, SequenceSlide } from '@/types/player';
import { getActiveTitleColors } from '@/utils/designPresets';
import {
    PRESENTER_CHANNEL_NAME,
    PresenterCommand,
    PresenterMessage,
    PresenterSnapshot,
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
    isStarted: boolean;
    isPlaying: boolean;
    isStandby: boolean;
    showEnded: boolean;
    isBlackout: boolean;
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
    isStarted,
    isPlaying,
    isStandby,
    showEnded,
    isBlackout,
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
        () => buildPresenterSlidePreview(currentSlide, mediaRotations, mediaDates),
        [currentSlide, mediaRotations, mediaDates]
    );
    const nextSlidePreview = useMemo(
        () => buildPresenterSlidePreview(rawNextSlide, mediaRotations, mediaDates),
        [rawNextSlide, mediaRotations, mediaDates]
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
            progressPct,
            overallProgressPct,
            overallProgressLabel,
            slideCounterLabel,
            currentSlide: currentSlidePreview,
            nextSlide: nextSlidePreview,
            titleStyle: settings.titleStyle,
            titleFont: settings.titleFont,
            titleColors,
            routeMapShowDistance: settings.routeMapShowDistance,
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
            settings.titleStyle,
            settings.titleFont,
            settings.routeMapShowDistance,
            titleColors,
            progressPct,
            overallProgressPct,
            overallProgressLabel,
            slideCounterLabel,
            currentSlidePreview,
            nextSlidePreview,
        ]
    );

    const snapshotRef = useRef<PresenterSnapshot>(snapshot);
    snapshotRef.current = snapshot;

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

        const handleMessage = (event: MessageEvent<PresenterMessage>) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'REQUEST_STATE') {
                presenterConnectedRef.current = true;
                postState();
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

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            channel.removeEventListener('message', handleMessage);
            handleBeforeUnload();
            channel.close();
            channelRef.current = null;
        };
    }, []);

    // Broadcast structural state changes immediately (slide, status, language, design, rotation)
    const structuralKey = [
        snapshot.lang,
        snapshot.isStarted ? 1 : 0,
        snapshot.isPlaying ? 1 : 0,
        snapshot.isStandby ? 1 : 0,
        snapshot.showEnded ? 1 : 0,
        snapshot.isBlackout ? 1 : 0,
        snapshot.showLoop ? 1 : 0,
        snapshot.slideCounterLabel,
        snapshot.currentSlide?.slideKey ?? '',
        snapshot.currentSlide?.rotation ?? 0,
        snapshot.currentSlide?.exifDate ?? '',
        snapshot.nextSlide?.slideKey ?? '',
        snapshot.nextSlide?.rotation ?? 0,
        snapshot.titleStyle,
        snapshot.titleFont,
        snapshot.titleColors.accentColor,
        snapshot.titleColors.textColor,
        snapshot.routeMapShowDistance ? 1 : 0,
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
