import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowClockwiseIcon,
    ArrowCounterClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    FilmStripIcon,
    FlagIcon,
    ImageIcon as ImageIcon,
    SparkleIcon,
    StackIcon,
    StarIcon,
    XIcon,
} from '@phosphor-icons/react';
import { MediaRotation, SequenceSlide, SlideShuffleMode } from '@/types/player';
import { cleanFilenameTitle } from '@/utils/mediaLoader';
import { getCachedThumbUrl, requestThumbUrl } from '@/utils/thumbCache';
import { useI18n } from '@/i18n';

const INITIAL_BATCH_SIZE = 60;
const BATCH_INCREMENT = 60;

interface OverviewOverlayProps {
    open: boolean;
    sequence: SequenceSlide[];
    currentIndex: number;
    initialChapterId?: string | null;
    openedFromSetup?: boolean;
    videoDurations: Record<string, number>;
    mediaRotations: Record<string, MediaRotation>;
    favoriteMediaKeys: Set<string>;
    chapterMediaOrders: Record<string, string[]>;
    slideShuffle: SlideShuffleMode;
    captionStripPrefix: boolean;
    onSelectSlide: (index: number) => void;
    onRotateMediaKey: (slideKey: string) => void;
    onToggleFavoriteKey: (slideKey: string) => void;
    onReorderChapterMedia: (chapterRawName: string, orderedMediaKeys: string[]) => void;
    onResetChapterOrder: (chapterRawName: string) => void;
    onClose: () => void;
}

function formatShortDuration(sec?: number): string {
    if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
    const total = Math.round(sec);
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
}

interface LazyThumbImageProps {
    cacheKey: string;
    sourceUrl: string;
    alt: string;
    rotation: MediaRotation;
    scrollRoot: HTMLElement | null;
}

function LazyThumbImage({
    cacheKey,
    sourceUrl,
    alt,
    rotation,
    scrollRoot,
}: LazyThumbImageProps) {
    const holderRef = useRef<HTMLDivElement | null>(null);
    const [thumbUrl, setThumbUrl] = useState<string | null>(() => getCachedThumbUrl(cacheKey));
    const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
    const [loaded, setLoaded] = useState<boolean>(() => Boolean(getCachedThumbUrl(cacheKey)));

    useEffect(() => {
        const cached = getCachedThumbUrl(cacheKey);
        if (cached) {
            setThumbUrl(cached);
            setLoaded(true);
            setFallbackToOriginal(false);
            return;
        }

        const el = holderRef.current;
        if (!el) return;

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
                } else {
                    setFallbackToOriginal(true);
                }
            });
        };

        if (typeof IntersectionObserver === 'undefined') {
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

        observer.observe(el);
        return () => {
            cancelled = true;
            cancelThumb?.();
            observer.disconnect();
        };
    }, [cacheKey, sourceUrl, scrollRoot]);

    const isQuarterTurn = rotation === 90 || rotation === 270;
    const imgStyle =
        rotation !== 0
            ? {
                  transform: `rotate(${rotation}deg)${isQuarterTurn ? ' scale(1.78)' : ''}`,
              }
            : undefined;

    const displaySrc = thumbUrl ?? (fallbackToOriginal ? sourceUrl : null);

    return (
        <div ref={holderRef} className="absolute inset-0 bg-[#18181d] overflow-hidden">
            {!loaded && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center text-[#3c3c46]"
                >
                    <ImageIcon size={24} weight="duotone" />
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
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                        loaded ? 'opacity-100' : 'opacity-0'
                    }`}
                />
            )}
        </div>
    );
}

export function OverviewOverlay({
    open,
    sequence,
    currentIndex,
    initialChapterId,
    openedFromSetup,
    videoDurations,
    mediaRotations,
    favoriteMediaKeys,
    chapterMediaOrders,
    slideShuffle,
    captionStripPrefix,
    onSelectSlide,
    onRotateMediaKey,
    onToggleFavoriteKey,
    onReorderChapterMedia,
    onResetChapterOrder,
    onClose,
}: OverviewOverlayProps) {
    const { m, fmt } = useI18n();
    const [selectedChapterId, setSelectedChapterId] = useState<string>('__all__');
    const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_BATCH_SIZE);
    const [scrollContainer, setScrollContainer] = useState<HTMLDivElement | null>(null);
    const [draggedKey, setDraggedKey] = useState<string | null>(null);
    const [dragOverKey, setDragOverKey] = useState<string | null>(null);
    const sentinelRef = useRef<HTMLDivElement | null>(null);
    const activeCardRef = useRef<HTMLDivElement | null>(null);
    const scrolledForOpenRef = useRef(false);
    const prevOpenRef = useRef(false);

    useEffect(() => {
        if (open && !prevOpenRef.current) {
            setSelectedChapterId(initialChapterId || '__all__');
        }
        prevOpenRef.current = open;
    }, [open, initialChapterId]);

    const chapters = useMemo(() => {
        const map = new Map<string, { id: string; rawName: string; title: string; count: number }>();
        for (const s of sequence) {
            if (s.type === 'intro' || s.type === 'outro') continue;
            const existing = map.get(s.themeId);
            if (existing) {
                if (s.type === 'image' || s.type === 'video') existing.count += 1;
            } else {
                map.set(s.themeId, {
                    id: s.themeId,
                    rawName: s.themeRawName || s.themeId,
                    title: s.themeTitle,
                    count: s.type === 'image' || s.type === 'video' ? 1 : 0,
                });
            }
        }
        return Array.from(map.values());
    }, [sequence]);

    // Reset filter if selected chapter no longer exists (e.g. after switching folders)
    useEffect(() => {
        if (
            selectedChapterId !== '__all__' &&
            !chapters.some((ch) => ch.id === selectedChapterId)
        ) {
            setSelectedChapterId('__all__');
        }
    }, [chapters, selectedChapterId]);

    const activeChapter = useMemo(
        () =>
            selectedChapterId === '__all__'
                ? chapters.length === 1
                    ? chapters[0]
                    : null
                : chapters.find((ch) => ch.id === selectedChapterId) ?? null,
        [chapters, selectedChapterId]
    );

    const filteredEntries = useMemo(() => {
        return sequence
            .map((slide, index) => ({ slide, index }))
            .filter(({ slide }) => {
                if (selectedChapterId === '__all__') return true;
                return slide.themeId === selectedChapterId;
            });
    }, [sequence, selectedChapterId]);

    const chapterMediaKeys = useMemo(() => {
        if (!activeChapter) return [];
        return sequence
            .filter(
                (s) =>
                    s.themeId === activeChapter.id &&
                    (s.type === 'image' || s.type === 'video')
            )
            .map((s) => s.slideKey);
    }, [activeChapter, sequence]);

    const canManualReorder =
        Boolean(activeChapter) && slideShuffle === 'off' && chapterMediaKeys.length > 1;
    const hasManualOrder =
        Boolean(activeChapter && chapterMediaOrders[activeChapter.rawName]?.length);

    // Ensure the active slide is within the initial rendered batch when opening the overview
    useEffect(() => {
        if (!open) {
            scrolledForOpenRef.current = false;
            setDraggedKey(null);
            setDragOverKey(null);
            return;
        }
        const activePos = filteredEntries.findIndex((entry) => entry.index === currentIndex);
        const needed =
            activePos >= 0
                ? Math.max(
                      INITIAL_BATCH_SIZE,
                      Math.ceil((activePos + 16) / BATCH_INCREMENT) * BATCH_INCREMENT
                  )
                : INITIAL_BATCH_SIZE;
        setVisibleLimit(needed);
    }, [open, selectedChapterId, filteredEntries, currentIndex]);

    // Scroll active slide into view once per open
    useEffect(() => {
        if (!open || scrolledForOpenRef.current || !activeCardRef.current) return;
        scrolledForOpenRef.current = true;
        window.requestAnimationFrame(() => {
            activeCardRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
        });
    }, [open, visibleLimit]);

    const displayedEntries = useMemo(
        () => filteredEntries.slice(0, visibleLimit),
        [filteredEntries, visibleLimit]
    );
    const hasMore = displayedEntries.length < filteredEntries.length;

    // Auto-append next batch as the user scrolls near the bottom
    useEffect(() => {
        if (!open || !hasMore || !sentinelRef.current || !scrollContainer) return;
        if (typeof IntersectionObserver === 'undefined') return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisibleLimit((prev) =>
                        Math.min(filteredEntries.length, prev + BATCH_INCREMENT)
                    );
                }
            },
            {
                root: scrollContainer,
                rootMargin: '400px 0px',
            }
        );

        observer.observe(sentinelRef.current);
        return () => observer.disconnect();
    }, [open, hasMore, filteredEntries.length, scrollContainer]);

    const commitMove = (fromKey: string, toKey: string) => {
        if (!activeChapter || fromKey === toKey) return;
        const fromIdx = chapterMediaKeys.indexOf(fromKey);
        const toIdx = chapterMediaKeys.indexOf(toKey);
        if (fromIdx === -1 || toIdx === -1) return;
        const next = [...chapterMediaKeys];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        onReorderChapterMedia(activeChapter.rawName, next);
    };

    const moveByDelta = (mediaKey: string, delta: -1 | 1) => {
        if (!activeChapter) return;
        const idx = chapterMediaKeys.indexOf(mediaKey);
        const targetIdx = idx + delta;
        if (idx === -1 || targetIdx < 0 || targetIdx >= chapterMediaKeys.length) return;
        const next = [...chapterMediaKeys];
        const [moved] = next.splice(idx, 1);
        next.splice(targetIdx, 0, moved);
        onReorderChapterMedia(activeChapter.rawName, next);
    };

    const handleDragStart = (slideKey: string, e: DragEvent<HTMLDivElement>) => {
        setDraggedKey(slideKey);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', slideKey);
    };

    const handleDragOver = (slideKey: string, e: DragEvent<HTMLDivElement>) => {
        if (!draggedKey || draggedKey === slideKey) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverKey !== slideKey) {
            setDragOverKey(slideKey);
        }
    };

    const handleDrop = (targetKey: string, e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const sourceKey = draggedKey || e.dataTransfer.getData('text/plain');
        if (sourceKey && sourceKey !== targetKey) {
            commitMove(sourceKey, targetKey);
        }
        setDraggedKey(null);
        setDragOverKey(null);
    };

    const handleDragEnd = () => {
        setDraggedKey(null);
        setDragOverKey(null);
    };

    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={m.overview.ariaLabel}
            onClick={onClose}
            className="fixed inset-0 bg-black/90 backdrop-blur-xl z-50 flex flex-col p-4 md:p-8"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-[min(100%,1240px)] mx-auto flex flex-col h-full min-h-0 overflow-hidden"
            >
                {/* Header */}
                <header className="flex items-center justify-between gap-4 pb-3.5 md:pb-4 border-b border-white/10 shrink-0">
                    <div className="flex items-baseline gap-3 min-w-0">
                        <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-white">
                            {m.overview.title}
                        </h2>
                        <span className="text-xs md:text-sm text-[#a1a1aa] tabular-nums whitespace-nowrap">
                            {filteredEntries.length === sequence.length
                                ? fmt(m.overview.countAll, { total: sequence.length })
                                : fmt(m.overview.countFiltered, {
                                      shown: filteredEntries.length,
                                      total: sequence.length,
                                  })}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        title={
                            openedFromSetup
                                ? m.overview.backToMediaTitle
                                : m.overview.closeTitle
                        }
                        aria-label={
                            openedFromSetup
                                ? m.overview.backToMediaAria
                                : m.overview.closeAria
                        }
                        className={
                            openedFromSetup
                                ? 'h-10 px-3.5 rounded-lg bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] inline-flex items-center gap-1.5 text-xs font-medium text-[#e4e4e7] transition-colors shrink-0 cursor-pointer whitespace-nowrap'
                                : 'w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#d4d4dc] hover:bg-white/10 transition-colors shrink-0 cursor-pointer'
                        }
                    >
                        {openedFromSetup ? (
                            <span>{m.common.done}</span>
                        ) : (
                            <XIcon size={20} weight="duotone" />
                        )}
                    </button>
                </header>

                {/* Chapter filter tabs */}
                {chapters.length > 1 && (
                    <nav
                        aria-label={m.overview.filterAria}
                        className="flex items-center gap-1.5 overflow-x-auto pt-3 pb-1.5 shrink-0 no-scrollbar"
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedChapterId('__all__');
                                scrollContainer?.scrollTo({ top: 0 });
                            }}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                selectedChapterId === '__all__'
                                    ? 'bg-[#f97316] text-[#09090b]'
                                    : 'bg-[#1b1b20] text-[#d4d4dc] hover:bg-[#27272e]'
                            }`}
                        >
                            {m.overview.all}
                        </button>
                        {chapters.map((ch) => (
                            <button
                                key={ch.id}
                                type="button"
                                onClick={() => {
                                    setSelectedChapterId(ch.id);
                                    scrollContainer?.scrollTo({ top: 0 });
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    selectedChapterId === ch.id
                                        ? 'bg-[#f97316] text-[#09090b]'
                                        : 'bg-[#1b1b20] text-[#d4d4dc] hover:bg-[#27272e]'
                                }`}
                            >
                                {ch.title}
                                <span className="ml-1.5 opacity-70 tabular-nums">{ch.count}</span>
                            </button>
                        ))}
                    </nav>
                )}

                {/* Contextual sort hint / manual order reset */}
                <div className="flex items-center justify-between gap-3 py-2 text-xs text-[#a1a1aa] shrink-0">
                    <span className="truncate">
                        {!activeChapter
                            ? m.overview.hintPickChapter
                            : slideShuffle !== 'off'
                              ? m.overview.hintShuffleActive
                              : m.overview.hintReorder}
                    </span>
                    {activeChapter && hasManualOrder && (
                        <button
                            type="button"
                            onClick={() => onResetChapterOrder(activeChapter.rawName)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-[#fb923c] hover:bg-[#f97316]/12 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <ArrowCounterClockwiseIcon size={13} weight="duotone" />
                            <span>{m.overview.resetOrder}</span>
                        </button>
                    )}
                </div>

                {/* Dedicated scroll wrapper separated from the CSS Grid to prevent row collapse/overlap */}
                <div
                    ref={setScrollContainer}
                    className="setup-scroll overflow-y-auto overflow-x-hidden flex-1 min-h-0 py-2 pb-4 pr-1"
                >
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-3.5">
                        {displayedEntries.map(({ slide, index }) => {
                            const isActive = index === currentIndex;
                            const isMedia = slide.type === 'image' || slide.type === 'video';
                            const isImage = slide.type === 'image';
                            const isFavorite = isImage && favoriteMediaKeys.has(slide.slideKey);
                            const mediaPos = isMedia ? chapterMediaKeys.indexOf(slide.slideKey) : -1;
                            const isDraggable = canManualReorder && isMedia;
                            const isDragTarget = isDraggable && dragOverKey === slide.slideKey;
                            const isBeingDragged = isDraggable && draggedKey === slide.slideKey;
                            const durationText =
                                slide.type === 'video'
                                    ? formatShortDuration(
                                          videoDurations[slide.slideKey] ?? slide.durationSec
                                      )
                                    : '';
                            const rotation = mediaRotations[slide.slideKey] ?? 0;

                            return (
                                <div
                                    key={`${slide.slideKey}-${index}`}
                                    ref={isActive ? activeCardRef : undefined}
                                    role="button"
                                    tabIndex={0}
                                    draggable={isDraggable}
                                    onDragStart={
                                        isDraggable
                                            ? (e) => handleDragStart(slide.slideKey, e)
                                            : undefined
                                    }
                                    onDragOver={
                                        isDraggable
                                            ? (e) => handleDragOver(slide.slideKey, e)
                                            : undefined
                                    }
                                    onDragLeave={
                                        isDraggable
                                            ? () => {
                                                  if (dragOverKey === slide.slideKey) {
                                                      setDragOverKey(null);
                                                  }
                                              }
                                            : undefined
                                    }
                                    onDrop={
                                        isDraggable
                                            ? (e) => handleDrop(slide.slideKey, e)
                                            : undefined
                                    }
                                    onDragEnd={isDraggable ? handleDragEnd : undefined}
                                    onClick={() => {
                                        onSelectSlide(index);
                                        onClose();
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            onSelectSlide(index);
                                            onClose();
                                        }
                                    }}
                                    className={`group relative block w-full min-w-0 aspect-video rounded-xl overflow-hidden text-left border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f97316] bg-[#141416] ${
                                        isDragTarget
                                            ? 'border-[#f97316] ring-2 ring-[#f97316] scale-[1.02]'
                                            : isActive
                                              ? 'border-[#f97316] ring-2 ring-[#f97316]/60'
                                              : 'border-[#2a2a30] hover:border-[#52525e]'
                                    } ${isBeingDragged ? 'opacity-40 scale-95' : ''} ${
                                        isDraggable ? 'active:cursor-grabbing' : ''
                                    }`}
                                >
                                    {slide.type === 'image' && slide.url ? (
                                        <LazyThumbImage
                                            cacheKey={slide.url}
                                            sourceUrl={slide.url}
                                            alt={slide.name || m.defaults.photoFallback}
                                            rotation={rotation}
                                            scrollRoot={scrollContainer}
                                        />
                                    ) : slide.type === 'video' ? (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#19191f] px-3 text-center">
                                            <FilmStripIcon
                                                size={26}
                                                weight="duotone"
                                                className="text-[#f97316]"
                                            />
                                            <span className="text-[11px] font-medium text-[#e4e4e7] truncate max-w-full">
                                                {slide.name
                                                    ? cleanFilenameTitle(
                                                          slide.name,
                                                          captionStripPrefix
                                                      )
                                                    : m.defaults.videoFallback}
                                            </span>
                                            {durationText && (
                                                <span className="text-[10px] text-[#a1a1aa] tabular-nums">
                                                    {durationText}
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#16161b] px-3 text-center">
                                            {slide.type === 'intro' ? (
                                                <SparkleIcon
                                                    size={22}
                                                    weight="duotone"
                                                    className="text-[#f97316]"
                                                />
                                            ) : slide.type === 'outro' ? (
                                                <FlagIcon
                                                    size={22}
                                                    weight="duotone"
                                                    className="text-[#f97316]"
                                                />
                                            ) : (
                                                <StackIcon
                                                    size={22}
                                                    weight="duotone"
                                                    className="text-[#a1a1aa]"
                                                />
                                            )}
                                            <span className="text-xs font-semibold text-white truncate max-w-full">
                                                {slide.title || slide.themeTitle}
                                            </span>
                                            <span className="text-[10px] text-[#8e8e98]">
                                                {slide.type === 'intro'
                                                    ? m.overview.introLabel
                                                    : slide.type === 'outro'
                                                      ? m.overview.outroLabel
                                                      : m.overview.chapterLabel}
                                            </span>
                                        </div>
                                    )}

                                    {/* Subtle bottom gradient caption */}
                                    {slide.type === 'image' && (
                                        <div className="pointer-events-none absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-2 bg-gradient-to-t from-black/82 via-black/35 to-transparent flex items-end justify-between gap-1">
                                            <span className="text-[11px] text-white/92 truncate">
                                                {slide.name
                                                    ? cleanFilenameTitle(
                                                          slide.name,
                                                          captionStripPrefix
                                                      )
                                                    : slide.themeTitle}
                                            </span>
                                            <span className="text-[10px] text-white/70 tabular-nums shrink-0">
                                                {slide.mediaNumber}
                                            </span>
                                        </div>
                                    )}

                                    {/* Top-right actions: Favorite (image only) + Rotate */}
                                    {isMedia && (
                                        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                                            {isImage && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onToggleFavoriteKey(slide.slideKey);
                                                    }}
                                                    title={
                                                        isFavorite
                                                            ? m.overview.favoriteRemoveTitle
                                                            : m.overview.favoriteAddTitle
                                                    }
                                                    aria-label={
                                                        isFavorite
                                                            ? m.overview.favoriteRemoveAria
                                                            : m.overview.favoriteAddAria
                                                    }
                                                    className={`h-8 md:h-7 px-1.5 rounded-lg inline-flex items-center justify-center gap-0.5 transition-all cursor-pointer ${
                                                        isFavorite
                                                            ? 'bg-[#f97316] text-[#09090b] opacity-100 font-bold text-[10px]'
                                                            : 'w-8 md:w-7 px-0 bg-black/72 hover:bg-[#f97316] text-white hover:text-[#09090b] opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
                                                    }`}
                                                >
                                                    <StarIcon size={14} weight="duotone" />
                                                    {isFavorite && <span>2×</span>}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onRotateMediaKey(slide.slideKey);
                                                }}
                                                title={m.overview.rotateTitle}
                                                aria-label={fmt(m.overview.rotateAria, {
                                                    name: slide.name || m.defaults.mediaFallback,
                                                })}
                                                className="w-8 h-8 md:w-7 md:h-7 rounded-lg bg-black/72 hover:bg-[#f97316] text-white hover:text-[#09090b] inline-flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                            >
                                                <ArrowClockwiseIcon size={14} weight="duotone" />
                                            </button>
                                        </div>
                                    )}

                                    {/* Top-left: Active badge + optional compact reorder buttons for touch/keyboard */}
                                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                        {isActive && (
                                            <div className="pointer-events-none bg-[#f97316] text-[#09090b] text-[10px] font-bold px-1.5 py-0.5 rounded">
                                                {m.overview.activeBadge}
                                            </div>
                                        )}
                                        {isDraggable && mediaPos >= 0 && (
                                            <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                                                <button
                                                    type="button"
                                                    disabled={mediaPos === 0}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        moveByDelta(slide.slideKey, -1);
                                                    }}
                                                    title={m.overview.moveEarlier}
                                                    aria-label={m.overview.moveEarlier}
                                                    className="w-7 h-7 md:w-6 md:h-6 rounded-md bg-black/75 hover:bg-[#f97316] text-white hover:text-[#09090b] disabled:opacity-30 disabled:hover:bg-black/75 disabled:hover:text-white inline-flex items-center justify-center cursor-pointer disabled:cursor-default"
                                                >
                                                    <CaretLeftIcon size={13} weight="duotone" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={mediaPos === chapterMediaKeys.length - 1}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        moveByDelta(slide.slideKey, 1);
                                                    }}
                                                    title={m.overview.moveLater}
                                                    aria-label={m.overview.moveLater}
                                                    className="w-7 h-7 md:w-6 md:h-6 rounded-md bg-black/75 hover:bg-[#f97316] text-white hover:text-[#09090b] disabled:opacity-30 disabled:hover:bg-black/75 disabled:hover:text-white inline-flex items-center justify-center cursor-pointer disabled:cursor-default"
                                                >
                                                    <CaretRightIcon size={13} weight="duotone" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {hasMore && (
                        <div
                            ref={sentinelRef}
                            className="py-6 flex items-center justify-center"
                        >
                            <button
                                type="button"
                                onClick={() =>
                                    setVisibleLimit((prev) =>
                                        Math.min(filteredEntries.length, prev + BATCH_INCREMENT)
                                    )
                                }
                                className="px-4 py-2 rounded-lg bg-[#1b1b20] hover:bg-[#27272e] text-xs font-medium text-[#d4d4dc] transition-colors cursor-pointer tabular-nums"
                            >
                                {fmt(m.overview.loadMore, {
                                    shown: displayedEntries.length,
                                    total: filteredEntries.length,
                                })}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
