import { useEffect, useRef, useState } from 'react';
import { ImageIcon } from '@phosphor-icons/react';
import { MediaRotation } from '@/types/player';
import { getCachedThumbUrl, requestThumbUrl } from '@/utils/thumbCache';

interface ThumbImageProps {
    cacheKey: string;
    sourceUrl: string;
    alt: string;
    className?: string;
    iconSize?: number;
    rotation?: MediaRotation;
    scrollRoot?: HTMLElement | null;
    lazy?: boolean;
    fill?: boolean;
}

/**
 * Shared cached thumbnail loader used in both OverviewOverlay (lazy IntersectionObserver)
 * and MediaCheckSection (compact inline thumbnails).
 */
export function ThumbImage({
    cacheKey,
    sourceUrl,
    alt,
    className = '',
    iconSize = 22,
    rotation = 0,
    scrollRoot = null,
    lazy = false,
    fill = false,
}: ThumbImageProps) {
    const holderRef = useRef<HTMLDivElement | null>(null);
    const [thumbUrl, setThumbUrl] = useState<string | null>(() => getCachedThumbUrl(cacheKey));
    const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
    const [loaded, setLoaded] = useState<boolean>(() => Boolean(getCachedThumbUrl(cacheKey)));
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const cached = getCachedThumbUrl(cacheKey);
        if (cached) {
            setThumbUrl(cached);
            setLoaded(true);
            setFallbackToOriginal(false);
            setFailed(false);
            return;
        }

        setThumbUrl(null);
        setLoaded(false);
        setFallbackToOriginal(false);
        setFailed(false);

        let cancelled = false;
        let cancelThumb: (() => void) | null = null;

        const startLoad = () => {
            if (cancelThumb || cancelled) return;
            const req = requestThumbUrl(cacheKey, sourceUrl);
            cancelThumb = req.cancel;
            req.promise.then((generated) => {
                if (cancelled) return;
                if (generated) {
                    setThumbUrl(generated);
                } else if (fill) {
                    setFallbackToOriginal(true);
                } else {
                    setFailed(true);
                }
            });
        };

        if (!lazy || typeof IntersectionObserver === 'undefined' || !holderRef.current) {
            startLoad();
            return () => {
                cancelled = true;
                cancelThumb?.();
            };
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    startLoad();
                    observer.disconnect();
                }
            },
            {
                root: scrollRoot,
                rootMargin: '280px 0px',
            }
        );

        observer.observe(holderRef.current);
        return () => {
            cancelled = true;
            cancelThumb?.();
            observer.disconnect();
        };
    }, [cacheKey, sourceUrl, scrollRoot, lazy, fill]);

    const isQuarterTurn = rotation === 90 || rotation === 270;
    const imgStyle =
        rotation !== 0
            ? {
                  transform: `rotate(${rotation}deg)${isQuarterTurn ? ' scale(1.78)' : ''}`,
              }
            : undefined;

    const displaySrc = thumbUrl ?? (fallbackToOriginal ? sourceUrl : null);

    if (fill) {
        return (
            <div ref={holderRef} className="absolute inset-0 bg-[#18181d] overflow-hidden">
                {!loaded && (
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center text-[#3c3c46]"
                    >
                        <ImageIcon size={iconSize} weight="duotone" />
                    </div>
                )}
                {displaySrc && (
                    <img
                        src={displaySrc}
                        alt={alt}
                        decoding="async"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={imgStyle}
                        onLoad={() => setLoaded(true)}
                        onError={() => setFailed(true)}
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                            loaded ? 'opacity-100' : 'opacity-0'
                        }`}
                    />
                )}
            </div>
        );
    }

    if (failed || !displaySrc) {
        return (
            <div
                className={`rounded-md bg-[#0f0f12] flex items-center justify-center text-[#52525b] shrink-0 ${className}`.trim()}
            >
                <ImageIcon size={iconSize} weight="duotone" />
            </div>
        );
    }

    return (
        <img
            src={displaySrc}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            style={imgStyle}
            onError={() => setFailed(true)}
            className={`rounded-md object-cover bg-[#0f0f12] shrink-0 ${className}`.trim()}
        />
    );
}
