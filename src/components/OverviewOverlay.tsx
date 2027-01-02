import { DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowCounterClockwiseIcon, XIcon } from '@phosphor-icons/react';
import { MediaRotation, SequenceSlide, SlideShuffleMode } from '@/types/player';
import { moveArrayItem } from '@/utils/fileUtils';
import { useI18n } from '@/i18n';
import { OverviewSlideCard } from '@/components/overview/OverviewSlideCard';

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
    mediaCaptions: Record<string, string>;
    favoriteMediaKeys: Set<string>;
    chapterMediaOrders: Record<string, string[]>;
    slideShuffle: SlideShuffleMode;
    captionStripPrefix: boolean;
    onSelectSlide: (index: number) => void;
    onRotateMediaKey: (slideKey: string) => void;
    onSetMediaCaption: (slideKey: string, text: string) => void;
    onToggleFavoriteKey: (slideKey: string) => void;
    onReorderChapterMedia: (chapterRawName: string, orderedMediaKeys: string[]) => void;
    onResetChapterOrder: (chapterRawName: string) => void;
    onClose: () => void;
}

export function OverviewOverlay({
    open,
    sequence,
    currentIndex,
    initialChapterId,
    openedFromSetup,
    videoDurations,
    mediaRotations,
    mediaCaptions,
    favoriteMediaKeys,
    chapterMediaOrders,
    slideShuffle,
    captionStripPrefix,
    onSelectSlide,
    onRotateMediaKey,
    onSetMediaCaption,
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
        const map = new Map<
            string,
            { id: string; rawName: string; title: string; count: number }
        >();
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
            .filter(({ slide }) =>
                selectedChapterId === '__all__' ? true : slide.themeId === selectedChapterId
            );
    }, [sequence, selectedChapterId]);

    const chapterMediaKeys = useMemo(() => {
        if (!activeChapter) return [];
        return sequence
            .filter(
                (s) =>
                    s.themeId === activeChapter.id && (s.type === 'image' || s.type === 'video')
            )
            .map((s) => s.slideKey);
    }, [activeChapter, sequence]);

    const chapterMediaPosMap = useMemo(() => {
        const map = new Map<string, number>();
        chapterMediaKeys.forEach((key, idx) => map.set(key, idx));
        return map;
    }, [chapterMediaKeys]);

    const canManualReorder =
        Boolean(activeChapter) && slideShuffle === 'off' && chapterMediaKeys.length > 1;
    const hasManualOrder = Boolean(
        activeChapter && chapterMediaOrders[activeChapter.rawName]?.length
    );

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
            { root: scrollContainer, rootMargin: '400px 0px' }
        );

        observer.observe(sentinelRef.current);
        return () => observer.disconnect();
    }, [open, hasMore, filteredEntries.length, scrollContainer]);

    const reorderByIndices = (fromIdx: number, toIdx: number) => {
        if (!activeChapter) return;
        const next = moveArrayItem(chapterMediaKeys, fromIdx, toIdx);
        if (next !== chapterMediaKeys) {
            onReorderChapterMedia(activeChapter.rawName, next);
        }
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
        if (dragOverKey !== slideKey) setDragOverKey(slideKey);
    };

    const handleDrop = (targetKey: string, e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const sourceKey = draggedKey || e.dataTransfer.getData('text/plain');
        if (sourceKey && sourceKey !== targetKey) {
            reorderByIndices(
                chapterMediaPosMap.get(sourceKey) ?? -1,
                chapterMediaPosMap.get(targetKey) ?? -1
            );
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
                            openedFromSetup ? m.overview.backToMediaTitle : m.overview.closeTitle
                        }
                        aria-label={
                            openedFromSetup ? m.overview.backToMediaAria : m.overview.closeAria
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

                <div
                    ref={setScrollContainer}
                    className="setup-scroll overflow-y-auto overflow-x-hidden flex-1 min-h-0 py-2 pb-4 pr-1"
                >
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-3.5">
                        {displayedEntries.map(({ slide, index }) => {
                            const isMedia = slide.type === 'image' || slide.type === 'video';
                            const isDraggable = canManualReorder && isMedia;
                            const mediaPos = isMedia
                                ? chapterMediaPosMap.get(slide.slideKey) ?? -1
                                : -1;

                            return (
                                <OverviewSlideCard
                                    key={`${slide.slideKey}-${index}`}
                                    slide={slide}
                                    isActive={index === currentIndex}
                                    activeCardRef={activeCardRef}
                                    isFavorite={
                                        slide.type === 'image' &&
                                        favoriteMediaKeys.has(slide.slideKey)
                                    }
                                    isDraggable={isDraggable}
                                    isDragTarget={isDraggable && dragOverKey === slide.slideKey}
                                    isBeingDragged={isDraggable && draggedKey === slide.slideKey}
                                    mediaPos={mediaPos}
                                    chapterMediaLength={chapterMediaKeys.length}
                                    durationSec={
                                        slide.type === 'video'
                                            ? videoDurations[slide.slideKey] ?? slide.durationSec
                                            : undefined
                                    }
                                    rotation={mediaRotations[slide.slideKey] ?? 0}
                                    caption={mediaCaptions[slide.slideKey] ?? ''}
                                    captionStripPrefix={captionStripPrefix}
                                    scrollRoot={scrollContainer}
                                    onSelect={() => {
                                        onSelectSlide(index);
                                        onClose();
                                    }}
                                    onToggleFavorite={() => onToggleFavoriteKey(slide.slideKey)}
                                    onRotate={() => onRotateMediaKey(slide.slideKey)}
                                    onSaveCaption={(text) => onSetMediaCaption(slide.slideKey, text)}
                                    onMoveByDelta={(delta) =>
                                        reorderByIndices(mediaPos, mediaPos + delta)
                                    }
                                    onDragStart={(e) => handleDragStart(slide.slideKey, e)}
                                    onDragOver={(e) => handleDragOver(slide.slideKey, e)}
                                    onDragLeave={() => {
                                        if (dragOverKey === slide.slideKey) setDragOverKey(null);
                                    }}
                                    onDrop={(e) => handleDrop(slide.slideKey, e)}
                                    onDragEnd={handleDragEnd}
                                />
                            );
                        })}
                    </div>

                    {hasMore && (
                        <div ref={sentinelRef} className="py-6 flex items-center justify-center">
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
