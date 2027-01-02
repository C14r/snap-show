import { MutableRefObject } from 'react';
import { MediaRotation, PlayerSettings, SequenceSlide } from '@/types/player';
import { cleanFilenameTitle } from '@/utils/mediaLoader';
import { getActiveTitleColors, getTitleFontConfig } from '@/utils/designPresets';
import { getCachedThumbUrl } from '@/utils/thumbCache';
import { SlideOverlays } from '@/components/stage/SlideOverlays';

interface MediaSlideContentProps {
    layerId: string;
    item: SequenceSlide;
    isCurrentActive: boolean;
    settings: PlayerSettings;
    exifDate: string;
    customCaption?: string;
    rotation: MediaRotation;
    stageSize: { width: number; height: number };
    isMuted: boolean;
    photoFallbackLabel: string;
    videoElRef: MutableRefObject<HTMLVideoElement | null>;
    videoBgElRef: MutableRefObject<HTMLVideoElement | null>;
    activeVideoLayerIdRef: MutableRefObject<string>;
    advancedForLayerRef: MutableRefObject<string>;
    isPlayingRef: MutableRefObject<boolean>;
    maxDurationRef: MutableRefObject<number>;
    onProgressRef: MutableRefObject<(pct: number) => void>;
    onAdvanceRef: MutableRefObject<() => void>;
    onVideoErrorRef: MutableRefObject<() => void>;
}

export function MediaSlideContent({
    layerId,
    item,
    isCurrentActive,
    settings,
    exifDate,
    customCaption,
    rotation,
    stageSize,
    isMuted,
    photoFallbackLabel,
    videoElRef,
    videoBgElRef,
    activeVideoLayerIdRef,
    advancedForLayerRef,
    isPlayingRef,
    maxDurationRef,
    onProgressRef,
    onAdvanceRef,
    onVideoErrorRef,
}: MediaSlideContentProps) {
    const isVideoLayer = item.type === 'video';
    const useBlur = settings.portraitMode === 'blur';

    const trimmedCaption = customCaption?.trim() || '';
    const showCaption = Boolean(trimmedCaption) || settings.captionMode !== 'off';
    const showMiniCategory = Boolean(settings.showSlideCategory && item.themeTitle);
    const showBottomCaptionChapter =
        showCaption && settings.captionMode === 'chapter_filename' && !showMiniCategory;
    const showCategoryInBottomLeft = showMiniCategory && settings.titleStyle === 'background';
    const showCategoryInTopLeft = showMiniCategory && settings.titleStyle === 'accent';
    const showCategoryInBottomRight = showMiniCategory && settings.titleStyle === 'minimal';

    const titleFontConfig = getTitleFontConfig(settings.titleFont);
    const titleColors = getActiveTitleColors(settings);
    const cornerInsetPct = Math.max(0, settings.safeAreaPct);

    const cleanedFilename = item.name
        ? cleanFilenameTitle(item.name, settings.captionStripPrefix)
        : '';
    const displayCaption = trimmedCaption || cleanedFilename;

    const isGallery = settings.mediaFrame === 'gallery';
    const galleryPadX = isGallery
        ? Math.round(Math.max(20, Math.min(64, stageSize.width * 0.042)))
        : 0;
    const galleryPadY = isGallery
        ? Math.round(Math.max(20, Math.min(52, stageSize.height * 0.048)))
        : 0;
    const matBorderPad = isGallery
        ? Math.round(Math.max(8, Math.min(16, Math.min(stageSize.width, stageSize.height) * 0.014)))
        : 0;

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
          ? { width: '100%', height: '100%', transform: 'rotate(180deg)' }
          : { width: '100%', height: '100%' };

    const blurRotationStyle =
        rotation !== 0 ? { transform: `rotate(${rotation}deg) scale(1.18)` } : undefined;

    const frameContainerClass = isGallery
        ? 'inline-flex items-center justify-center max-w-full max-h-full bg-[#f4f4f1] shadow-[0_24px_70px_rgba(0,0,0,0.72)] border border-white/25 overflow-hidden'
        : 'w-full h-full flex items-center justify-center';

    return (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#09090b]">
            {useBlur &&
                item.url &&
                (isVideoLayer ? (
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
                ) : (
                    <div
                        className="absolute -inset-10 bg-cover bg-center blur-[36px] brightness-[0.38] saturate-115 scale-108 transition-transform duration-300"
                        style={{
                            backgroundImage: `url("${getCachedThumbUrl(item.slideKey) || item.url}")`,
                            ...blurRotationStyle,
                        }}
                        aria-hidden="true"
                    />
                ))}

            <div
                className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
                style={safeAreaFrameStyle}
            >
                <div
                    className="flex items-center justify-center transition-transform duration-300 ease-out"
                    style={rotationWrapperStyle}
                >
                    {isVideoLayer ? (
                        <div
                            className={frameContainerClass}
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
                                    if (
                                        !isCurrentActive ||
                                        activeVideoLayerIdRef.current !== layerId
                                    ) {
                                        return;
                                    }
                                    const v = e.currentTarget;
                                    const limit = maxDurationRef.current;
                                    const effectiveMax = limit > 0 ? limit : v.duration;
                                    if (
                                        effectiveMax &&
                                        Number.isFinite(effectiveMax) &&
                                        effectiveMax > 0
                                    ) {
                                        onProgressRef.current(
                                            Math.min(100, (v.currentTime / effectiveMax) * 100)
                                        );
                                    }
                                    if (
                                        limit > 0 &&
                                        v.currentTime >= limit &&
                                        isPlayingRef.current &&
                                        advancedForLayerRef.current !== layerId
                                    ) {
                                        advancedForLayerRef.current = layerId;
                                        onAdvanceRef.current();
                                    }
                                }}
                                onEnded={() => {
                                    if (
                                        !isCurrentActive ||
                                        activeVideoLayerIdRef.current !== layerId
                                    ) {
                                        return;
                                    }
                                    if (
                                        isPlayingRef.current &&
                                        advancedForLayerRef.current !== layerId
                                    ) {
                                        advancedForLayerRef.current = layerId;
                                        onAdvanceRef.current();
                                    }
                                }}
                                onError={() => {
                                    if (
                                        !isCurrentActive ||
                                        activeVideoLayerIdRef.current !== layerId
                                    ) {
                                        return;
                                    }
                                    if (advancedForLayerRef.current !== layerId) {
                                        advancedForLayerRef.current = layerId;
                                        onVideoErrorRef.current();
                                        if (isPlayingRef.current) {
                                            onAdvanceRef.current();
                                        }
                                    }
                                }}
                            />
                        </div>
                    ) : (
                        item.url && (
                            <div
                                className={frameContainerClass}
                                style={isGallery ? { padding: `${matBorderPad}px` } : undefined}
                            >
                                <div
                                    className={
                                        isGallery
                                            ? 'overflow-hidden max-w-full max-h-full flex'
                                            : 'w-full h-full flex items-center justify-center'
                                    }
                                >
                                    <img
                                        src={item.url}
                                        alt={displayCaption || item.name || photoFallbackLabel}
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
                        )
                    )}
                </div>
            </div>

            <SlideOverlays
                themeTitle={item.themeTitle}
                cleanedFilename={displayCaption}
                exifDate={exifDate}
                cornerInsetPct={cornerInsetPct}
                titleFontConfig={titleFontConfig}
                titleColors={titleColors}
                showCaption={showCaption}
                showBottomCaptionChapter={showBottomCaptionChapter}
                showCategoryInTopLeft={showCategoryInTopLeft}
                showCategoryInBottomLeft={showCategoryInBottomLeft}
                showCategoryInBottomRight={showCategoryInBottomRight}
            />
        </div>
    );
}
