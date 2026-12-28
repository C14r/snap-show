import { useEffect, useRef, useState } from 'react';
import { MediaRotation, PlayerSettings, SequenceSlide } from '@/types/player';
import { getActiveTitleColors, getTitleFontConfig, hexToRgba } from '@/utils/designPresets';
import { cleanFilenameTitle } from '@/utils/mediaLoader';
import { formatMediaCountForLang, useI18n } from '@/i18n';

interface StageProps {
    slide: SequenceSlide | null;
    transitionNonce: number;
    upcomingSlides: SequenceSlide[];
    settings: PlayerSettings;
    mediaDates: Record<string, string>;
    mediaRotations: Record<string, MediaRotation>;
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

export function Stage({
    slide,
    transitionNonce,
    upcomingSlides,
    settings,
    mediaDates,
    mediaRotations,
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
    const clickTimerRef = useRef<number | null>(null);
    const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
    const lastTouchTimeRef = useRef<number>(0);
    const touchSwipedRef = useRef<boolean>(false);

    const onAdvanceRef = useRef(onAdvanceSlide);
    const onProgressRef = useRef(onProgressChange);
    const onVideoErrorRef = useRef(onVideoError);
    const isPlayingRef = useRef(isPlaying);
    const maxDurationRef = useRef(settings.videoMaxDuration);

    useEffect(() => {
        const el = stageRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (rect && rect.width > 0 && rect.height > 0) {
                setStageSize({ width: rect.width, height: rect.height });
            }
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        return () => {
            if (clickTimerRef.current !== null) {
                window.clearTimeout(clickTimerRef.current);
            }
        };
    }, []);

    onAdvanceRef.current = onAdvanceSlide;
    onProgressRef.current = onProgressChange;
    onVideoErrorRef.current = onVideoError;
    isPlayingRef.current = isPlaying;
    maxDurationRef.current = settings.videoMaxDuration;

    // Swap double-buffer layers on slide change; update active layer in-place when preserving position
    useEffect(() => {
        if (!slide) {
            setSlotA(null);
            setSlotB(null);
            setExitingSlot(null);
            return;
        }

        if (lastNonceRef.current === transitionNonce) {
            // Same slide kept across settings update -> refresh slide metadata without re-triggering animation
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

        if (nextSlot === 'a') {
            setSlotA(newLayer);
        } else {
            setSlotB(newLayer);
        }

        // Wait two animation frames so the browser paints the starting transform/opacity before transitioning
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

    // Preload next 2 images via Image()
    useEffect(() => {
        const imagesToPreload = upcomingSlides
            .filter((s) => s.type === 'image' && s.url)
            .slice(0, 2);

        imagesToPreload.forEach((item) => {
            if (!item.url) return;
            const img = new Image();
            img.src = item.url;
        });
    }, [upcomingSlides]);

    // Find next upcoming video within next 3 slides for background buffering
    const nextVideoUrl = upcomingSlides.slice(0, 3).find((s) => s.type === 'video' && s.url)?.url ?? null;

    const renderLayerContent = (layer: LayerState, isCurrentActive: boolean) => {
        const item = layer.slide;
        const isVideoLayer = item.type === 'video';
        const useBlur = settings.portraitMode === 'blur';

        const showCaption =
            settings.captionMode !== 'off' && (item.type === 'image' || item.type === 'video');
        const showMiniCategory =
            Boolean(settings.showSlideCategory && item.themeTitle) &&
            (item.type === 'image' || item.type === 'video');
        const showBottomCaptionChapter =
            showCaption && settings.captionMode === 'chapter_filename' && !showMiniCategory;
        const showCategoryInBottomLeft = showMiniCategory && settings.titleStyle === 'background';
        const showCategoryInTopLeft = showMiniCategory && settings.titleStyle === 'accent';
        const showCategoryInBottomRight = showMiniCategory && settings.titleStyle === 'minimal';
        const exifDate =
            settings.showExifDate && item.type === 'image'
                ? mediaDates[item.slideKey] || item.exifDate || ''
                : '';
        const showOverlay =
            (item.type === 'image' || item.type === 'video') &&
            (showCaption || !!exifDate || showCategoryInBottomLeft);

        const titleFontConfig = getTitleFontConfig(settings.titleFont);
        const titleColors = getActiveTitleColors(settings);
        const cornerInsetPct = Math.max(0, settings.safeAreaPct);

        const cleanedFilename = item.name
            ? cleanFilenameTitle(item.name, settings.captionStripPrefix)
            : '';

        const isGallery = settings.mediaFrame === 'gallery';
        const galleryPadX = isGallery ? Math.round(Math.max(20, Math.min(64, stageSize.width * 0.042))) : 0;
        const galleryPadY = isGallery ? Math.round(Math.max(20, Math.min(52, stageSize.height * 0.048))) : 0;
        const matBorderPad = isGallery ? Math.round(Math.max(8, Math.min(16, Math.min(stageSize.width, stageSize.height) * 0.014))) : 0;

        const safeAreaInset = settings.safeAreaPct > 0 ? `${settings.safeAreaPct}%` : undefined;
        const hasToneFilter = settings.brightnessPct !== 100 || settings.contrastPct !== 100;
        const mediaFilterStyle = hasToneFilter
            ? { filter: `brightness(${settings.brightnessPct}%) contrast(${settings.contrastPct}%)` }
            : undefined;
        const safeAreaFrameStyle: React.CSSProperties | undefined =
            safeAreaInset || isGallery
                ? {
                      inset: safeAreaInset ?? '0px',
                      padding: isGallery ? `${galleryPadY}px ${galleryPadX}px` : undefined,
                  }
                : undefined;

        const rotation: MediaRotation = mediaRotations[item.slideKey] ?? 0;
        const isQuarterTurn = rotation === 90 || rotation === 270;
        const innerFactor = Math.max(0.5, 1 - (2 * settings.safeAreaPct) / 100);
        const innerW = Math.max(120, stageSize.width * innerFactor - galleryPadX * 2);
        const innerH = Math.max(120, stageSize.height * innerFactor - galleryPadY * 2);
        const rotationWrapperStyle: React.CSSProperties = isQuarterTurn
            ? {
                  width: `${innerH}px`,
                  height: `${innerW}px`,
                  transform: `rotate(${rotation}deg)`,
                  flexShrink: 0,
              }
            : rotation === 180
                ? {
                      width: '100%',
                      height: '100%',
                      transform: 'rotate(180deg)',
                  }
                : {
                      width: '100%',
                      height: '100%',
                  };
        const blurRotationStyle =
            rotation !== 0 ? { transform: `rotate(${rotation}deg) scale(1.18)` } : undefined;

        if (item.type === 'intro' || item.type === 'title' || item.type === 'outro') {
            const isIntro = item.type === 'intro';
            const isOutro = item.type === 'outro';
            const style = settings.titleStyle;
            const { accentColor, textColor } = getActiveTitleColors(settings);
            const subtitleText =
                isIntro || isOutro
                    ? item.subtitle || ''
                    : settings.titleCount
                        ? formatMediaCountForLang(item.photoCount ?? 0, item.videoCount ?? 0, lang)
                        : '';

            return (
                <div className="relative w-full h-full flex flex-col items-center justify-center text-center px-[8vw] bg-[#09090b] overflow-hidden">
                    {style === 'background' && item.bgUrl && (
                        <>
                            <div
                                className="absolute -inset-8 bg-cover bg-center blur-[24px] brightness-[0.28] saturate-110 scale-110"
                                style={{ backgroundImage: `url("${item.bgUrl}")` }}
                            />
                            <div
                                className="absolute inset-0"
                                style={{
                                    background:
                                        'radial-gradient(circle at center, rgba(9,9,11,0.28) 0%, rgba(9,9,11,0.86) 100%)',
                                }}
                            />
                        </>
                    )}

                    <div className="relative z-10 max-w-5xl flex flex-col items-center gap-4">
                        {(isIntro || isOutro) && (
                            <p
                                className="text-sm md:text-base font-medium tracking-[0.18em]"
                                style={{
                                    color: accentColor,
                                    fontFamily: titleFontConfig.family,
                                }}
                            >
                                {isIntro ? m.stage.introEyebrow : m.stage.outroEyebrow}
                            </p>
                        )}
                        <h2
                            className="leading-[1.06] text-balance"
                            style={{
                                fontSize: 'clamp(2.4rem, 6.2vw, 5.6rem)',
                                color: textColor,
                                fontFamily: titleFontConfig.family,
                                fontWeight: titleFontConfig.fontWeight,
                                letterSpacing: titleFontConfig.letterSpacing,
                            }}
                        >
                            {item.title}
                        </h2>
                        {style === 'accent' && (
                            <div
                                className="w-24 h-1 rounded-full my-1"
                                style={{ backgroundColor: accentColor }}
                                aria-hidden="true"
                            />
                        )}
                        {subtitleText && (
                            <p
                                className="font-normal max-w-2xl leading-relaxed text-balance"
                                style={{
                                    fontSize: 'clamp(1.05rem, 2.2vw, 1.55rem)',
                                    color: hexToRgba(textColor, 0.72),
                                }}
                            >
                                {subtitleText}
                            </p>
                        )}
                    </div>
                </div>
            );
        }

        if (isVideoLayer) {
            return (
                <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#09090b]">
                    {useBlur && item.url && (
                        <video
                            ref={isCurrentActive ? videoBgElRef : undefined}
                            src={item.url}
                            preload="auto"
                            muted
                            playsInline
                            aria-hidden="true"
                            style={blurRotationStyle}
                            className="absolute -inset-10 w-[calc(100%+80px)] h-[calc(100%+80px)] object-cover blur-[36px] brightness-[0.38] saturate-115 scale-108 pointer-events-none transition-transform duration-300"
                        />
                    )}
                    <div
                        className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
                        style={safeAreaFrameStyle}
                    >
                        <div
                            className="flex items-center justify-center transition-transform duration-300 ease-out"
                            style={rotationWrapperStyle}
                        >
                            <div
                                className={
                                    isGallery
                                        ? 'inline-flex items-center justify-center max-w-full max-h-full bg-[#f4f4f1] shadow-[0_24px_70px_rgba(0,0,0,0.72)] border border-white/25 overflow-hidden'
                                        : 'w-full h-full flex items-center justify-center'
                                }
                                style={isGallery ? { padding: `${matBorderPad}px` } : undefined}
                            >
                                <video
                                    ref={isCurrentActive ? videoElRef : undefined}
                                    src={item.url}
                                    preload="auto"
                                    playsInline
                                    muted={isMuted || settings.videoAudioMode === 'mute'}
                                    style={
                                        isGallery
                                            ? {
                                                  ...mediaFilterStyle,
                                                  maxWidth: '100%',
                                                  maxHeight: '100%',
                                              }
                                            : mediaFilterStyle
                                    }
                                    className={
                                        isGallery
                                            ? 'max-w-full max-h-full w-auto h-auto object-contain block'
                                            : 'w-full h-full object-contain block'
                                    }
                                    onTimeUpdate={(e) => {
                                        if (!isCurrentActive || activeVideoLayerIdRef.current !== layer.id) return;
                                        const v = e.currentTarget;
                                        const limit = maxDurationRef.current;
                                        const effectiveMax = limit > 0 ? limit : v.duration;
                                        if (effectiveMax && Number.isFinite(effectiveMax) && effectiveMax > 0) {
                                            onProgressRef.current(Math.min(100, (v.currentTime / effectiveMax) * 100));
                                        }
                                        if (
                                            limit > 0 &&
                                            v.currentTime >= limit &&
                                            isPlayingRef.current &&
                                            advancedForLayerRef.current !== layer.id
                                        ) {
                                            advancedForLayerRef.current = layer.id;
                                            onAdvanceRef.current();
                                        }
                                    }}
                                    onEnded={() => {
                                        if (!isCurrentActive || activeVideoLayerIdRef.current !== layer.id) return;
                                        if (isPlayingRef.current && advancedForLayerRef.current !== layer.id) {
                                            advancedForLayerRef.current = layer.id;
                                            onAdvanceRef.current();
                                        }
                                    }}
                                    onError={() => {
                                        if (!isCurrentActive || activeVideoLayerIdRef.current !== layer.id) return;
                                        if (advancedForLayerRef.current !== layer.id) {
                                            advancedForLayerRef.current = layer.id;
                                            onVideoErrorRef.current();
                                            if (isPlayingRef.current) {
                                                onAdvanceRef.current();
                                            }
                                        }
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    {showCategoryInTopLeft && (
                        <div
                            className="pointer-events-none absolute top-0 left-0 z-20 pt-8 pb-16 pl-10 pr-24 max-w-[65%]"
                            style={{
                                top: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                left: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                background:
                                    'radial-gradient(ellipse at top left, rgba(9,9,11,0.68) 0%, rgba(9,9,11,0.28) 48%, transparent 78%)',
                            }}
                        >
                            <div
                                className="text-sm md:text-lg leading-tight truncate drop-shadow-sm"
                                style={{
                                    color: titleColors.textColor,
                                    fontFamily: titleFontConfig.family,
                                    fontWeight: titleFontConfig.fontWeight,
                                    letterSpacing: titleFontConfig.letterSpacing,
                                }}
                            >
                                {item.themeTitle}
                            </div>
                            <div
                                className="w-8 h-[2px] rounded-full mt-1.5"
                                style={{ backgroundColor: titleColors.accentColor }}
                                aria-hidden="true"
                            />
                        </div>
                    )}

                    {showOverlay && (cleanedFilename || exifDate || showCategoryInBottomLeft) && (
                        <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 pt-20 pb-8 px-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                            style={{
                                bottom: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                left: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                right: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            }}
                        >
                            <div className="text-left max-w-4xl">
                                {showCategoryInBottomLeft && (
                                    <div
                                        className="text-sm md:text-base tracking-[0.04em] mb-1 truncate drop-shadow-sm"
                                        style={{
                                            color: titleColors.accentColor,
                                            fontFamily: titleFontConfig.family,
                                            fontWeight: titleFontConfig.fontWeight,
                                        }}
                                    >
                                        {item.themeTitle}
                                    </div>
                                )}
                                {showBottomCaptionChapter && (
                                    <div className="text-xs md:text-sm font-medium text-[#d4d4dc] tracking-wide mb-0.5">
                                        {item.themeTitle}
                                    </div>
                                )}
                                {showCaption && cleanedFilename && (
                                    <div className="text-base md:text-xl font-medium text-white/95 truncate drop-shadow-sm">
                                        {cleanedFilename}
                                    </div>
                                )}
                                {exifDate && (
                                    <div className="text-xs md:text-sm text-[#d4d4dc]/90 tabular-nums mt-0.5">
                                        {exifDate}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {showCategoryInBottomRight && (
                        <div
                            className="pointer-events-none absolute bottom-0 right-0 z-20 pb-8 pt-14 pr-10 pl-20 max-w-[55%]"
                            style={{
                                bottom: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                right: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                                background:
                                    'radial-gradient(ellipse at bottom right, rgba(9,9,11,0.65) 0%, rgba(9,9,11,0.22) 52%, transparent 80%)',
                            }}
                        >
                            <div
                                className="text-right text-xs md:text-base truncate drop-shadow-sm"
                                style={{
                                    color: hexToRgba(titleColors.textColor, 0.88),
                                    fontFamily: titleFontConfig.family,
                                    fontWeight: titleFontConfig.fontWeight,
                                    letterSpacing: titleFontConfig.letterSpacing,
                                }}
                            >
                                {item.themeTitle}
                            </div>
                        </div>
                    )}
                </div>
            );
        }

        // Image slide
        return (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#09090b]">
                {useBlur && item.url && (
                    <div
                        className="absolute -inset-10 bg-cover bg-center blur-[36px] brightness-[0.38] saturate-115 scale-108 transition-transform duration-300"
                        style={{
                            backgroundImage: `url("${item.url}")`,
                            ...blurRotationStyle,
                        }}
                        aria-hidden="true"
                    />
                )}
                <div
                    className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
                    style={safeAreaFrameStyle}
                >
                    <div
                        className="flex items-center justify-center transition-transform duration-300 ease-out"
                        style={rotationWrapperStyle}
                    >
                        {item.url && (
                            <div
                                className={
                                    isGallery
                                        ? 'inline-flex items-center justify-center max-w-full max-h-full bg-[#f4f4f1] shadow-[0_24px_70px_rgba(0,0,0,0.72)] border border-white/25 overflow-hidden'
                                        : 'w-full h-full flex items-center justify-center'
                                }
                                style={isGallery ? { padding: `${matBorderPad}px` } : undefined}
                            >
                                <div className={isGallery ? 'overflow-hidden max-w-full max-h-full flex' : 'w-full h-full flex items-center justify-center'}>
                                    <img
                                        src={item.url}
                                        alt={cleanedFilename || item.name || m.defaults.photoFallback}
                                        referrerPolicy="no-referrer"
                                        style={mediaFilterStyle}
                                        className={
                                            isGallery
                                                ? 'slide-img max-w-full max-h-full w-auto h-auto object-contain block origin-center will-change-transform'
                                                : 'slide-img w-full h-full object-contain block origin-center will-change-transform'
                                        }
                                        draggable={false}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {showCategoryInTopLeft && (
                    <div
                        className="pointer-events-none absolute top-0 left-0 z-20 pt-8 pb-16 pl-10 pr-24 max-w-[65%]"
                        style={{
                            top: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            left: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            background:
                                'radial-gradient(ellipse at top left, rgba(9,9,11,0.68) 0%, rgba(9,9,11,0.28) 48%, transparent 78%)',
                        }}
                    >
                        <div
                            className="text-sm md:text-lg leading-tight truncate drop-shadow-sm"
                            style={{
                                color: titleColors.textColor,
                                fontFamily: titleFontConfig.family,
                                fontWeight: titleFontConfig.fontWeight,
                                letterSpacing: titleFontConfig.letterSpacing,
                            }}
                        >
                            {item.themeTitle}
                        </div>
                        <div
                            className="w-8 h-[2px] rounded-full mt-1.5"
                            style={{ backgroundColor: titleColors.accentColor }}
                            aria-hidden="true"
                        />
                    </div>
                )}

                {showOverlay && (cleanedFilename || exifDate || showCategoryInBottomLeft) && (
                    <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 pt-20 pb-8 px-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                        style={{
                            bottom: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            left: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            right: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                        }}
                    >
                        <div className="text-left max-w-4xl">
                            {showCategoryInBottomLeft && (
                                <div
                                    className="text-sm md:text-base tracking-[0.04em] mb-1 truncate drop-shadow-sm"
                                    style={{
                                        color: titleColors.accentColor,
                                        fontFamily: titleFontConfig.family,
                                        fontWeight: titleFontConfig.fontWeight,
                                    }}
                                >
                                    {item.themeTitle}
                                </div>
                            )}
                            {showBottomCaptionChapter && (
                                <div className="text-xs md:text-sm font-medium text-[#d4d4dc] tracking-wide mb-0.5">
                                    {item.themeTitle}
                                </div>
                            )}
                            {showCaption && cleanedFilename && (
                                <div className="text-base md:text-xl font-medium text-white/95 truncate drop-shadow-sm">
                                    {cleanedFilename}
                                </div>
                            )}
                            {exifDate && (
                                <div className="text-xs md:text-sm text-[#d4d4dc]/90 tabular-nums mt-0.5">
                                    {exifDate}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {showCategoryInBottomRight && (
                    <div
                        className="pointer-events-none absolute bottom-0 right-0 z-20 pb-8 pt-14 pr-10 pl-20 max-w-[55%]"
                        style={{
                            bottom: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            right: cornerInsetPct > 0 ? `${cornerInsetPct}%` : undefined,
                            background:
                                'radial-gradient(ellipse at bottom right, rgba(9,9,11,0.65) 0%, rgba(9,9,11,0.22) 52%, transparent 80%)',
                        }}
                    >
                        <div
                            className="text-right text-xs md:text-base truncate drop-shadow-sm"
                            style={{
                                color: hexToRgba(titleColors.textColor, 0.88),
                                fontFamily: titleFontConfig.family,
                                fontWeight: titleFontConfig.fontWeight,
                                letterSpacing: titleFontConfig.letterSpacing,
                            }}
                        >
                            {item.themeTitle}
                        </div>
                    </div>
                )}
            </div>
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

    const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
        lastTouchTimeRef.current = Date.now();
        touchSwipedRef.current = false;
        if (e.touches.length !== 1) {
            touchStartRef.current = null;
            return;
        }
        const t = e.touches[0];
        touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    };

    const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
        lastTouchTimeRef.current = Date.now();
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || !slide || isBlackout || e.changedTouches.length !== 1) return;

        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        const dt = Date.now() - start.time;

        if (dt < 600 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            touchSwipedRef.current = true;
            if (dx < 0) {
                onNextSlide();
            } else {
                onPrevSlide();
            }
        }
    };

    const handleStageClick = (e: React.MouseEvent<HTMLElement>) => {
        if (!slide || isBlackout) return;
        if (touchSwipedRef.current) {
            touchSwipedRef.current = false;
            return;
        }

        const isRecentTouch = Date.now() - lastTouchTimeRef.current < 650;
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);

        // On touch devices, tapping while controls are hidden reveals them instead of skipping accidentally
        if (isRecentTouch && !controlsVisible) {
            onShowControls();
            return;
        }

        if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
        }

        clickTimerRef.current = window.setTimeout(() => {
            clickTimerRef.current = null;
            if (!settings.stageClickNav || (relX >= 0.35 && relX <= 0.65)) {
                onToggleControls();
            } else if (relX < 0.35) {
                onPrevSlide();
            } else {
                onNextSlide();
            }
        }, isRecentTouch ? 0 : 210);
    };

    const handleStageDoubleClick = () => {
        if (Date.now() - lastTouchTimeRef.current < 650) return;
        if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
        }
        if (!slide) return;
        onToggleFullscreen();
    };

    return (
        <main
            ref={stageRef}
            onClick={handleStageClick}
            onDoubleClick={handleStageDoubleClick}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={stageClasses}
            aria-label={m.stage.ariaLabel}
        >
            <div
                key={slotA ? `a-${slotA.id}` : 'a-empty'}
                className={getLayerClass('a', slotA)}
            >
                {slotA && renderLayerContent(slotA, activeSlot === 'a')}
            </div>
            <div
                key={slotB ? `b-${slotB.id}` : 'b-empty'}
                className={getLayerClass('b', slotB)}
            >
                {slotB && renderLayerContent(slotB, activeSlot === 'b')}
            </div>

            {/* Blackout curtain (PowerPoint-style B key) */}
            <div
                aria-hidden={!isBlackout}
                className={`fixed inset-0 bg-black z-25 pointer-events-none transition-opacity duration-500 ease-out ${
                    isBlackout ? 'opacity-100' : 'opacity-0'
                }`}
            />

            {/* Smooth fade-to-black curtain when a non-looping show finishes */}
            <div
                aria-hidden={!showEnded}
                className={`fixed inset-0 bg-black z-24 flex flex-col items-center justify-center gap-5 px-6 text-center transition-opacity duration-[2400ms] ease-out ${
                    showEnded ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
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

            {/* Subtle welcome mode hint until show is started */}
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

            {/* Silent background video preloader for smoother projector transitions */}
            {nextVideoUrl && nextVideoUrl !== slide?.url && (
                <video
                    key={`preload-${nextVideoUrl}`}
                    src={nextVideoUrl}
                    preload="auto"
                    muted
                    playsInline
                    aria-hidden="true"
                    className="hidden"
                />
            )}
        </main>
    );
}
