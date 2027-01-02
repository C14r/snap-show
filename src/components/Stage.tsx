import { memo, useEffect, useRef, useState } from 'react';
import { MediaRotation, PlayerSettings, SequenceSlide } from '@/types/player';
import { getActiveTitleColors, getTitleFontConfig } from '@/utils/designPresets';
import { formatMediaCountForLang, useI18n } from '@/i18n';
import { useStageGestures } from '@/hooks/useStageGestures';
import { RouteMapSlide } from '@/components/stage/RouteMapSlide';
import { TitleCardSlide } from '@/components/stage/TitleCardSlide';
import { MediaSlideContent } from '@/components/stage/MediaSlideContent';

interface StageProps {
    slide: SequenceSlide | null;
    transitionNonce: number;
    upcomingSlides: SequenceSlide[];
    settings: PlayerSettings;
    mediaDates: Record<string, string>;
    mediaRotations: Record<string, MediaRotation>;
    mediaCaptions: Record<string, string>;
    isPlaying: boolean;
    isStandby: boolean;
    isMuted: boolean;
    isBlackout: boolean;
    showEnded: boolean;
    controlsVisible: boolean;
    cursorHidden: boolean;
    onProgressChange: (pct: number) => void;
    onAdvanceSlide: () => void;
    onPrevSlide: () => void;
    onNextSlide: () => void;
    onToggleControls: () => void;
    onShowControls: () => void;
    onStartStandby: () => void;
    onRestartShow: () => void;
    onToggleFullscreen: () => void;
    onVideoError: () => void;
}

interface LayerState {
    id: string;
    slide: SequenceSlide;
    kenBurnsDir: 'in' | 'out';
}

export const Stage = memo(function Stage({
    slide,
    transitionNonce,
    upcomingSlides,
    settings,
    mediaDates,
    mediaRotations,
    mediaCaptions,
    isPlaying,
    isStandby,
    isMuted,
    isBlackout,
    showEnded,
    controlsVisible,
    cursorHidden,
    onProgressChange,
    onAdvanceSlide,
    onPrevSlide,
    onNextSlide,
    onToggleControls,
    onShowControls,
    onStartStandby,
    onRestartShow,
    onToggleFullscreen,
    onVideoError,
}: StageProps) {
    const { lang, m } = useI18n();
    const [slotA, setSlotA] = useState<LayerState | null>(null);
    const [slotB, setSlotB] = useState<LayerState | null>(null);
    const [activeSlot, setActiveSlot] = useState<'a' | 'b'>('a');
    const [exitingSlot, setExitingSlot] = useState<'a' | 'b' | null>(null);
    const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => ({
        width: typeof window !== 'undefined' ? window.innerWidth : 1920,
        height: typeof window !== 'undefined' ? window.innerHeight : 1080,
    }));

    const stageRef = useRef<HTMLElement | null>(null);
    const lastNonceRef = useRef<number>(-1);
    const kenBurnsToggleRef = useRef<boolean>(true);
    const activeSlotRef = useRef<'a' | 'b'>('a');
    const advancedForLayerRef = useRef<string>('');
    const videoElRef = useRef<HTMLVideoElement | null>(null);
    const videoBgElRef = useRef<HTMLVideoElement | null>(null);
    const activeVideoLayerIdRef = useRef<string>('');
    const preloadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

    const onAdvanceRef = useRef(onAdvanceSlide);
    const onProgressRef = useRef(onProgressChange);
    const onVideoErrorRef = useRef(onVideoError);
    const isPlayingRef = useRef(isPlaying);
    const maxDurationRef = useRef(settings.videoMaxDuration);

    onAdvanceRef.current = onAdvanceSlide;
    onProgressRef.current = onProgressChange;
    onVideoErrorRef.current = onVideoError;
    isPlayingRef.current = isPlaying;
    maxDurationRef.current = settings.videoMaxDuration;

    const gestures = useStageGestures({
        slide,
        isBlackout,
        controlsVisible,
        stageClickNav: settings.stageClickNav,
        onPrevSlide,
        onNextSlide,
        onToggleControls,
        onShowControls,
        onToggleFullscreen,
    });

    useEffect(() => {
        const el = stageRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        let rafId = 0;
        let latestW = 0;
        let latestH = 0;
        const observer = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (!rect || rect.width <= 0 || rect.height <= 0) return;
            latestW = Math.round(rect.width);
            latestH = Math.round(rect.height);
            if (rafId) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = 0;
                setStageSize((prev) =>
                    prev.width === latestW && prev.height === latestH
                        ? prev
                        : { width: latestW, height: latestH }
                );
            });
        });
        observer.observe(el);
        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            observer.disconnect();
        };
    }, []);

    // Swap double-buffer layers on slide change; update active layer in-place when preserving position
    useEffect(() => {
        if (!slide) {
            setSlotA(null);
            setSlotB(null);
            setExitingSlot(null);
            return;
        }

        if (lastNonceRef.current === transitionNonce) {
            if (activeSlotRef.current === 'a') {
                setSlotA((prev) => (prev ? { ...prev, slide } : prev));
            } else {
                setSlotB((prev) => (prev ? { ...prev, slide } : prev));
            }
            return;
        }

        lastNonceRef.current = transitionNonce;
        const prevSlot = activeSlotRef.current;
        const nextSlot: 'a' | 'b' = prevSlot === 'a' ? 'b' : 'a';
        const nextDir: 'in' | 'out' = kenBurnsToggleRef.current ? 'in' : 'out';
        kenBurnsToggleRef.current = !kenBurnsToggleRef.current;

        const newLayer: LayerState = {
            id: `${transitionNonce}:${slide.slideKey}`,
            slide,
            kenBurnsDir: nextDir,
        };

        if (nextSlot === 'a') setSlotA(newLayer);
        else setSlotB(newLayer);

        let raf2 = 0;
        const raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
                activeSlotRef.current = nextSlot;
                setActiveSlot(nextSlot);
                setExitingSlot(prevSlot);
            });
        });

        return () => {
            window.cancelAnimationFrame(raf1);
            if (raf2) window.cancelAnimationFrame(raf2);
        };
    }, [slide, transitionNonce]);

    // Synchronize video playback, mute, and blurred background mirror video
    useEffect(() => {
        const activeLayer = activeSlot === 'a' ? slotA : slotB;
        const isVideo = activeLayer?.slide.type === 'video';
        const video = videoElRef.current;
        const bgVideo = videoBgElRef.current;

        if (!isVideo || !video) {
            activeVideoLayerIdRef.current = '';
            return;
        }

        activeVideoLayerIdRef.current = activeLayer.id;
        const shouldMuteVideo = isMuted || settings.videoAudioMode === 'mute';
        video.muted = shouldMuteVideo;
        video.volume = shouldMuteVideo ? 0 : 1;

        if (isPlaying) {
            if (bgVideo && Math.abs(bgVideo.currentTime - video.currentTime) > 0.25) {
                try {
                    bgVideo.currentTime = video.currentTime;
                } catch {
                    // Ignore seek errors before metadata is loaded
                }
            }
            video.play().catch(() => {});
            bgVideo?.play().catch(() => {});
        } else {
            video.pause();
            bgVideo?.pause();
        }
    }, [activeSlot, slotA, slotB, isPlaying, isMuted, settings.videoAudioMode]);

    // Preload and decode next 2 images, retaining references until they leave the window
    useEffect(() => {
        const nextUrls = upcomingSlides
            .filter((s) => s.type === 'image' && Boolean(s.url))
            .slice(0, 2)
            .map((s) => s.url as string);
        const keep = new Set(nextUrls);
        if (slide?.type === 'image' && slide.url) {
            keep.add(slide.url);
        }

        const cache = preloadedImagesRef.current;
        for (const key of Array.from(cache.keys())) {
            if (!keep.has(key)) {
                cache.delete(key);
            }
        }
        for (const url of nextUrls) {
            if (cache.has(url)) continue;
            const img = new Image();
            img.decoding = 'async';
            img.src = url;
            if (typeof img.decode === 'function') {
                img.decode().catch(() => {});
            }
            cache.set(url, img);
        }
    }, [slide?.type, slide?.url, upcomingSlides]);

    const nextVideoUrl =
        upcomingSlides.slice(0, 3).find((s) => s.type === 'video' && s.url)?.url ?? null;

    const renderLayerContent = (layer: LayerState, isCurrentActive: boolean) => {
        const item = layer.slide;
        if (item.type === 'intro' || item.type === 'title' || item.type === 'outro') {
            const isIntro = item.type === 'intro';
            const isOutro = item.type === 'outro';
            const subtitle =
                isIntro || isOutro
                    ? item.subtitle || ''
                    : settings.titleCount
                      ? formatMediaCountForLang(item.photoCount ?? 0, item.videoCount ?? 0, lang)
                      : '';
            return (
                <TitleCardSlide
                    title={item.title || item.themeTitle}
                    subtitle={subtitle}
                    eyebrow={
                        isIntro
                            ? m.stage.introEyebrow
                            : isOutro
                              ? m.stage.outroEyebrow
                              : undefined
                    }
                    bgUrl={item.bgUrl}
                    titleStyle={settings.titleStyle}
                    fontConfig={getTitleFontConfig(settings.titleFont)}
                    colors={getActiveTitleColors(settings)}
                    variant="stage"
                />
            );
        }

        if (item.type === 'map' && item.fromCoords && item.toCoords) {
            return (
                <RouteMapSlide
                    fromCoords={item.fromCoords}
                    toCoords={item.toCoords}
                    fromLabel={item.fromLabel || ''}
                    toLabel={item.toLabel || item.themeTitle}
                    visitedCoords={item.visitedCoords}
                    distanceKm={item.distanceKm}
                    showDistance={settings.routeMapShowDistance}
                    durationSec={settings.routeMapDuration}
                    fontConfig={getTitleFontConfig(settings.titleFont)}
                    colors={getActiveTitleColors(settings)}
                    variant="stage"
                    animateKey={layer.id}
                />
            );
        }

        const exifDate =
            settings.showExifDate && item.type === 'image'
                ? mediaDates[item.slideKey] || item.exifDate || ''
                : '';

        return (
            <MediaSlideContent
                layerId={layer.id}
                item={item}
                isCurrentActive={isCurrentActive}
                settings={settings}
                exifDate={exifDate}
                customCaption={mediaCaptions[item.slideKey]}
                rotation={mediaRotations[item.slideKey] ?? 0}
                stageSize={stageSize}
                isMuted={isMuted}
                photoFallbackLabel={m.defaults.photoFallback}
                videoElRef={videoElRef}
                videoBgElRef={videoBgElRef}
                activeVideoLayerIdRef={activeVideoLayerIdRef}
                advancedForLayerRef={advancedForLayerRef}
                isPlayingRef={isPlayingRef}
                maxDurationRef={maxDurationRef}
                onProgressRef={onProgressRef}
                onAdvanceRef={onAdvanceRef}
                onVideoErrorRef={onVideoErrorRef}
            />
        );
    };

    const getLayerClass = (slot: 'a' | 'b', layer: LayerState | null) => {
        const classes = ['slide-layer'];
        if (activeSlot === slot && layer) classes.push('is-active');
        else if (exitingSlot === slot && layer) classes.push('is-exiting');
        if (settings.kenBurns && layer?.slide.type === 'image') {
            classes.push(layer.kenBurnsDir === 'in' ? 'ken-burns-in' : 'ken-burns-out');
        }
        return classes.join(' ');
    };

    const stageClasses = [
        'fixed inset-0 w-screen h-screen bg-[#09090b] overflow-hidden select-none',
        `trans-${settings.transStyle}`,
        !isPlaying ? 'stage-paused' : '',
        cursorHidden ? 'cursor-none' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <main
            ref={stageRef}
            onClick={gestures.handleStageClick}
            onDoubleClick={gestures.handleStageDoubleClick}
            onTouchStart={gestures.handleTouchStart}
            onTouchEnd={gestures.handleTouchEnd}
            className={stageClasses}
            aria-label={m.stage.ariaLabel}
        >
            <div key={slotA ? `a-${slotA.id}` : 'a-empty'} className={getLayerClass('a', slotA)}>
                {slotA && renderLayerContent(slotA, activeSlot === 'a')}
            </div>
            <div key={slotB ? `b-${slotB.id}` : 'b-empty'} className={getLayerClass('b', slotB)}>
                {slotB && renderLayerContent(slotB, activeSlot === 'b')}
            </div>

            <div
                aria-hidden={!isBlackout}
                className={`fixed inset-0 bg-black z-25 pointer-events-none transition-opacity duration-500 ease-out ${
                    isBlackout ? 'opacity-100' : 'opacity-0'
                }`}
            />

            <div
                aria-hidden={!showEnded}
                className={`fixed inset-0 bg-black z-24 flex flex-col items-center justify-center gap-5 px-6 text-center transition-opacity duration-[2400ms] ease-out ${
                    showEnded
                        ? 'opacity-100 pointer-events-auto'
                        : 'opacity-0 pointer-events-none'
                }`}
            >
                <p className="font-display text-2xl md:text-4xl font-semibold text-white/92 tracking-tight">
                    {m.stage.showEnded}
                </p>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onRestartShow();
                    }}
                    className="h-11 px-6 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] text-sm font-semibold active:scale-95 transition-all cursor-pointer"
                >
                    {m.stage.restartButton}
                </button>
            </div>

            {isStandby && !isBlackout && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onStartStandby();
                    }}
                    className={`fixed left-1/2 -translate-x-1/2 z-20 text-center px-5 py-2.5 md:py-2 rounded-full bg-black/60 border border-white/12 backdrop-blur-md text-xs md:text-sm text-[#e4e4e7] active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                        controlsVisible
                            ? 'bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+6.75rem)] md:bottom-28'
                            : 'bottom-[max(1.5rem,env(safe-area-inset-bottom))] md:bottom-8'
                    }`}
                >
                    <span className="md:hidden">
                        {m.stage.standbyMobilePrefix}
                        <strong className="text-white font-semibold">
                            {m.stage.standbyMobileAction}
                        </strong>
                    </span>
                    <span className="hidden md:inline">
                        {m.stage.standbyDesktopPrefix}
                        <strong className="text-white font-semibold">
                            {m.stage.standbyDesktopKey}
                        </strong>
                        {m.stage.standbyDesktopSuffix}
                    </span>
                </button>
            )}

            {nextVideoUrl && nextVideoUrl !== slide?.url && (
                <video
                    key={`preload-${nextVideoUrl}`}
                    src={nextVideoUrl}
                    preload="metadata"
                    muted
                    playsInline
                    aria-hidden="true"
                    className="hidden"
                />
            )}
        </main>
    );
});
