import { DragEvent, RefObject } from 'react';
import {
    ArrowClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    FilmStripIcon,
    FlagIcon,
    MapTrifoldIcon,
    SparkleIcon,
    StackIcon,
    StarIcon,
} from '@phosphor-icons/react';
import { MediaRotation, SequenceSlide } from '@/types/player';
import { formatDistanceKm } from '@/utils/geoUtils';
import { cleanFilenameTitle } from '@/utils/mediaLoader';
import { useI18n } from '@/i18n';
import { ThumbImage } from '@/components/ui/ThumbImage';

function formatShortDuration(sec?: number): string {
    if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
    const total = Math.round(sec);
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
}

interface OverviewSlideCardProps {
    slide: SequenceSlide;
    isActive: boolean;
    activeCardRef?: RefObject<HTMLDivElement | null>;
    isFavorite: boolean;
    isDraggable: boolean;
    isDragTarget: boolean;
    isBeingDragged: boolean;
    mediaPos: number;
    chapterMediaLength: number;
    durationSec?: number;
    rotation: MediaRotation;
    captionStripPrefix: boolean;
    scrollRoot: HTMLElement | null;
    onSelect: () => void;
    onToggleFavorite: () => void;
    onRotate: () => void;
    onMoveByDelta: (delta: -1 | 1) => void;
    onDragStart: (e: DragEvent<HTMLDivElement>) => void;
    onDragOver: (e: DragEvent<HTMLDivElement>) => void;
    onDragLeave: () => void;
    onDrop: (e: DragEvent<HTMLDivElement>) => void;
    onDragEnd: () => void;
}

export function OverviewSlideCard({
    slide,
    isActive,
    activeCardRef,
    isFavorite,
    isDraggable,
    isDragTarget,
    isBeingDragged,
    mediaPos,
    chapterMediaLength,
    durationSec,
    rotation,
    captionStripPrefix,
    scrollRoot,
    onSelect,
    onToggleFavorite,
    onRotate,
    onMoveByDelta,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
    onDragEnd,
}: OverviewSlideCardProps) {
    const { m, fmt } = useI18n();
    const isMedia = slide.type === 'image' || slide.type === 'video';
    const isImage = slide.type === 'image';
    const durationText = slide.type === 'video' ? formatShortDuration(durationSec) : '';

    return (
        <div
            ref={isActive ? activeCardRef : undefined}
            role="button"
            tabIndex={0}
            draggable={isDraggable}
            onDragStart={isDraggable ? onDragStart : undefined}
            onDragOver={isDraggable ? onDragOver : undefined}
            onDragLeave={isDraggable ? onDragLeave : undefined}
            onDrop={isDraggable ? onDrop : undefined}
            onDragEnd={isDraggable ? onDragEnd : undefined}
            onClick={onSelect}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect();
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
                <ThumbImage
                    cacheKey={slide.slideKey}
                    sourceUrl={slide.url}
                    alt={slide.name || m.defaults.photoFallback}
                    rotation={rotation}
                    scrollRoot={scrollRoot}
                    lazy
                    fill
                    iconSize={24}
                />
            ) : slide.type === 'video' ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#19191f] px-3 text-center">
                    <FilmStripIcon size={26} weight="duotone" className="text-[#f97316]" />
                    <span className="text-[11px] font-medium text-[#e4e4e7] truncate max-w-full">
                        {slide.name
                            ? cleanFilenameTitle(slide.name, captionStripPrefix)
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
                        <SparkleIcon size={22} weight="duotone" className="text-[#f97316]" />
                    ) : slide.type === 'outro' ? (
                        <FlagIcon size={22} weight="duotone" className="text-[#f97316]" />
                    ) : slide.type === 'map' ? (
                        <MapTrifoldIcon size={22} weight="duotone" className="text-[#f97316]" />
                    ) : (
                        <StackIcon size={22} weight="duotone" className="text-[#a1a1aa]" />
                    )}
                    <span className="text-xs font-semibold text-white truncate max-w-full">
                        {slide.title || slide.themeTitle}
                    </span>
                    <span className="text-[10px] text-[#8e8e98] tabular-nums">
                        {slide.type === 'intro'
                            ? m.overview.introLabel
                            : slide.type === 'outro'
                              ? m.overview.outroLabel
                              : slide.type === 'map'
                                ? slide.distanceKm
                                    ? `${m.overview.mapLabel} · ${formatDistanceKm(slide.distanceKm)}`
                                    : m.overview.mapLabel
                                : m.overview.chapterLabel}
                    </span>
                </div>
            )}

            {slide.type === 'image' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-2 bg-gradient-to-t from-black/82 via-black/35 to-transparent flex items-end justify-between gap-1">
                    <span className="text-[11px] text-white/92 truncate">
                        {slide.name
                            ? cleanFilenameTitle(slide.name, captionStripPrefix)
                            : slide.themeTitle}
                    </span>
                    <span className="text-[10px] text-white/70 tabular-nums shrink-0">
                        {slide.mediaNumber}
                    </span>
                </div>
            )}

            {isMedia && (
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    {isImage && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite();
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
                            onRotate();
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
                                onMoveByDelta(-1);
                            }}
                            title={m.overview.moveEarlier}
                            aria-label={m.overview.moveEarlier}
                            className="w-7 h-7 md:w-6 md:h-6 rounded-md bg-black/75 hover:bg-[#f97316] text-white hover:text-[#09090b] disabled:opacity-30 disabled:hover:bg-black/75 disabled:hover:text-white inline-flex items-center justify-center cursor-pointer disabled:cursor-default"
                        >
                            <CaretLeftIcon size={13} weight="duotone" />
                        </button>
                        <button
                            type="button"
                            disabled={mediaPos === chapterMediaLength - 1}
                            onClick={(e) => {
                                e.stopPropagation();
                                onMoveByDelta(1);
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
}
