import { useEffect, useRef, useState } from 'react';
import { ImageIcon } from '@phosphor-icons/react';
import { formatMediaCountForLang } from '@/i18n';
import { getTitleFontConfig } from '@/utils/designPresets';
import { PresenterSlidePreview, PresenterSnapshot } from '@/utils/presenterChannel';
import { RouteMapSlide } from '@/components/stage/RouteMapSlide';
import { TitleCardSlide } from '@/components/stage/TitleCardSlide';

interface SlidePreviewFrameProps {
    slide: PresenterSlidePreview;
    snapshot: PresenterSnapshot;
    isPlaying: boolean;
    compact?: boolean;
}

export function SlidePreviewFrame({
    slide,
    snapshot,
    isPlaying,
    compact = false,
}: SlidePreviewFrameProps) {
    const [imgFailed, setImgFailed] = useState(false);
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        setImgFailed(false);
    }, [slide.slideKey, slide.url]);

    useEffect(() => {
        if (slide.type !== 'video') return;
        const el = videoRef.current;
        if (!el) return;
        el.muted = true;
        if (!compact && isPlaying) el.play().catch(() => {});
        else el.pause();
    }, [slide.type, slide.slideKey, compact, isPlaying]);

    if (slide.type === 'intro' || slide.type === 'title' || slide.type === 'outro') {
        const subtitle =
            slide.type === 'title'
                ? formatMediaCountForLang(
                      slide.photoCount ?? 0,
                      slide.videoCount ?? 0,
                      snapshot.lang
                  )
                : slide.subtitle || '';

        return (
            <TitleCardSlide
                title={slide.title || slide.themeTitle}
                subtitle={subtitle}
                bgUrl={slide.bgUrl}
                titleStyle={snapshot.titleStyle}
                fontConfig={getTitleFontConfig(snapshot.titleFont)}
                colors={snapshot.titleColors}
                compact={compact}
                variant="preview"
            />
        );
    }

    if (slide.type === 'map' && slide.fromCoords && slide.toCoords) {
        return (
            <RouteMapSlide
                fromCoords={slide.fromCoords}
                toCoords={slide.toCoords}
                fromLabel={slide.fromLabel || ''}
                toLabel={slide.toLabel || slide.themeTitle}
                visitedCoords={slide.visitedCoords}
                distanceKm={slide.distanceKm}
                showDistance={snapshot.routeMapShowDistance}
                fontConfig={getTitleFontConfig(snapshot.titleFont)}
                colors={snapshot.titleColors}
                compact={compact}
                variant="preview"
                animateKey={slide.slideKey}
            />
        );
    }

    const rotation = slide.rotation;
    const isQuarterTurn = rotation === 90 || rotation === 270;
    const mediaClass = isQuarterTurn
        ? 'max-w-[56.25%] max-h-[177.77%] w-auto h-auto object-contain'
        : 'max-w-full max-h-full w-auto h-auto object-contain';
    const rotationStyle: React.CSSProperties | undefined =
        rotation !== 0 ? { transform: `rotate(${rotation}deg)` } : undefined;

    if (!slide.url || imgFailed) {
        return (
            <div className="w-full h-full bg-[#111114] flex flex-col items-center justify-center gap-2 text-[#52525b]">
                <ImageIcon size={compact ? 22 : 34} weight="duotone" />
                {slide.name && !compact && (
                    <span className="text-xs text-[#7c7c86] px-4 truncate max-w-full">
                        {slide.name}
                    </span>
                )}
            </div>
        );
    }

    if (slide.type === 'video') {
        return (
            <div className="w-full h-full bg-[#09090b] flex items-center justify-center overflow-hidden">
                <video
                    ref={videoRef}
                    src={slide.url}
                    muted
                    playsInline
                    preload="metadata"
                    onError={() => setImgFailed(true)}
                    className={mediaClass}
                    style={rotationStyle}
                />
            </div>
        );
    }

    return (
        <div className="w-full h-full bg-[#09090b] flex items-center justify-center overflow-hidden">
            <img
                src={slide.url}
                alt={slide.name || slide.themeTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={mediaClass}
                style={rotationStyle}
            />
        </div>
    );
}
