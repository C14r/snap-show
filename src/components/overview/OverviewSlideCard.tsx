import { DragEvent, RefObject, useEffect, useRef, useState } from 'react';
import {
    ArrowClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    CheckIcon,
    FilmStripIcon,
    FlagIcon,
    MapTrifoldIcon,
    PencilSimpleIcon,
    SparkleIcon,
    StackIcon,
    StarIcon,
    XIcon,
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
    caption: string;
    captionStripPrefix: boolean;
    scrollRoot: HTMLElement | null;
    onSelect: () => void;
    onToggleFavorite: () => void;
    onRotate: () => void;
    onSaveCaption: (text: string) => void;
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
    caption,
    captionStripPrefix,
    scrollRoot,
    onSelect,
    onToggleFavorite,
    onRotate,
    onSaveCaption,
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
    const trimmedCaption = caption.trim();
    const [isEditingCaption, setIsEditingCaption] = useState(false);
    const [draftCaption, setDraftCaption] = useState(caption);
    const captionInputRef = useRef<HTMLInputElement | null>(null);
    const skipBlurSaveRef = useRef(false);

    useEffect(() => {
        if (!isEditingCaption) {
            setDraftCaption(caption);
        }
    }, [caption, isEditingCaption]);

    useEffect(() => {
        if (isEditingCaption) {
            const raf = window.requestAnimationFrame(() => {
                captionInputRef.current?.focus();
                captionInputRef.current?.select();
            });
            return () => window.cancelAnimationFrame(raf);
        }
    }, [isEditingCaption]);

    const commitCaptionEdit = () => {
        if (skipBlurSaveRef.current) {
            skipBlurSaveRef.current = false;
            return;
        }
        onSaveCaption(draftCaption);
        setIsEditingCaption(false);
    };

    const cancelCaptionEdit = () => {
        skipBlurSaveRef.current = true;
        setDraftCaption(caption);
        setIsEditingCaption(false);
    };

    const canDragCard = isDraggable && !isEditingCaption;
    const fallbackLabel = slide.name
        ? cleanFilenameTitle(slide.name, captionStripPrefix)
        : slide.type === 'video'
          ? m.defaults.videoFallback
          : slide.themeTitle;

    return (
        <div
            ref={isActive ? activeCardRef : undefined}
            role="button"
            tabIndex={0}
            draggable={canDragCard}
            onDragStart={canDragCard ? onDragStart : undefined}
            onDragOver={canDragCard ? onDragOver : undefined}
            onDragLeave={canDragCard ? onDragLeave : undefined}
            onDrop={canDragCard ? onDrop : undefined}
            onDragEnd={canDragCard ? onDragEnd : undefined}
            onClick={() => {
                if (isEditingCaption) return;
                onSelect();
            }}
            onKeyDown={(e) => {
                if (isEditingCaption) return;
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
                        {trimmedCaption || fallbackLabel}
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

            {isMedia && isEditingCaption && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="absolute inset-x-0 bottom-0 z-20 p-1.5 bg-black/90 border-t border-white/15 flex items-center gap-1"
                >
                    <input
                        ref={captionInputRef}
                        type="text"
                        value={draftCaption}
                        placeholder={m.captions.placeholder}
                        onChange={(e) => setDraftCaption(e.target.value)}
                        onBlur={commitCaptionEdit}
                        onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                commitCaptionEdit();
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelCaptionEdit();
                            }
                        }}
                        aria-label={m.captions.ariaLabel}
                        className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[#141416] border border-[#3a3a44] focus:border-[#f97316] focus:outline-none text-[11px] text-white placeholder:text-[#71717a]"
                    />
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={commitCaptionEdit}
                        title={m.captions.saveTitle}
                        aria-label={m.captions.saveTitle}
                        className="w-7 h-7 rounded-md bg-[#f97316] text-[#09090b] inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <CheckIcon size={13} weight="bold" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={cancelCaptionEdit}
                        title={m.common.cancel}
                        aria-label={m.common.cancel}
                        className="w-7 h-7 rounded-md bg-[#27272e] text-[#d4d4dc] hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <XIcon size={13} weight="bold" />
                    </button>
                </div>
            )}

            {slide.type === 'image' && !isEditingCaption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-2 bg-gradient-to-t from-black/82 via-black/35 to-transparent flex items-end justify-between gap-1">
                    <span
                        className={`text-[11px] truncate ${
                            trimmedCaption ? 'text-white font-medium' : 'text-white/92'
                        }`}
                    >
                        {trimmedCaption || fallbackLabel}
                    </span>
                    <span className="text-[10px] text-white/70 tabular-nums shrink-0">
                        {slide.mediaNumber}
                    </span>
                </div>
            )}

            {isMedia && !isEditingCaption && (
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            skipBlurSaveRef.current = false;
                            setDraftCaption(caption);
                            setIsEditingCaption(true);
                        }}
                        title={m.captions.editTitle}
                        aria-label={m.captions.editTitle}
                        className={`w-8 h-8 md:w-7 md:h-7 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                            trimmedCaption
                                ? 'bg-[#f97316]/90 text-[#09090b] opacity-100'
                                : 'bg-black/72 hover:bg-[#f97316] text-white hover:text-[#09090b] opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
                        }`}
                    >
                        <PencilSimpleIcon size={14} weight="duotone" />
                    </button>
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
