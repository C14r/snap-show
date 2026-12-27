import { useMemo, useState } from 'react';
import { ArrowClockwise, FilmStrip, Flag, Sparkle, Stack, X } from '@phosphor-icons/react';
import { MediaRotation, SequenceSlide } from '../types/player';
import { cleanFilenameTitle } from '../utils/mediaLoader';

interface OverviewOverlayProps {
    open: boolean;
    sequence: SequenceSlide[];
    currentIndex: number;
    videoDurations: Record<string, number>;
    mediaRotations: Record<string, MediaRotation>;
    captionStripPrefix: boolean;
    onSelectSlide: (index: number) => void;
    onRotateMediaKey: (slideKey: string) => void;
    onClose: () => void;
}

function formatShortDuration(sec?: number): string {
    if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
    const total = Math.round(sec);
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function OverviewOverlay({
    open,
    sequence,
    currentIndex,
    videoDurations,
    mediaRotations,
    captionStripPrefix,
    onSelectSlide,
    onRotateMediaKey,
    onClose,
}: OverviewOverlayProps) {
    const [selectedChapterId, setSelectedChapterId] = useState<string>('__all__');

    const chapters = useMemo(() => {
        const map = new Map<string, { id: string; title: string; count: number }>();
        for (const s of sequence) {
            if (s.type === 'intro' || s.type === 'outro') continue;
            const existing = map.get(s.themeId);
            if (existing) {
                if (s.type === 'image' || s.type === 'video') existing.count += 1;
            } else {
                map.set(s.themeId, {
                    id: s.themeId,
                    title: s.themeTitle,
                    count: s.type === 'image' || s.type === 'video' ? 1 : 0,
                });
            }
        }
        return Array.from(map.values());
    }, [sequence]);

    const visibleEntries = useMemo(() => {
        return sequence
            .map((slide, index) => ({ slide, index }))
            .filter(({ slide }) => {
                if (selectedChapterId === '__all__') return true;
                return slide.themeId === selectedChapterId;
            });
    }, [sequence, selectedChapterId]);

    if (!open) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Folien- und Kapitelübersicht"
            onClick={onClose}
            className="fixed inset-0 bg-black/88 backdrop-blur-xl z-50 flex flex-col p-5 md:p-8"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-[min(100%,1240px)] mx-auto flex flex-col h-full overflow-hidden"
            >
                {/* Header */}
                <header className="flex items-center justify-between gap-4 pb-4 border-b border-white/10 shrink-0">
                    <div className="flex items-baseline gap-3 min-w-0">
                        <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-white">
                            Übersicht
                        </h2>
                        <span className="text-xs md:text-sm text-[#a1a1aa] tabular-nums whitespace-nowrap">
                            {sequence.length} Folien
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        title="Übersicht schließen (G / Esc)"
                        aria-label="Übersicht schließen"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#d4d4dc] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                    >
                        <X size={20} weight="duotone" />
                    </button>
                </header>

                {/* Chapter filter tabs */}
                {chapters.length > 1 && (
                    <nav
                        aria-label="Kapitel filtern"
                        className="flex items-center gap-1.5 overflow-x-auto py-3.5 shrink-0 setup-scroll"
                    >
                        <button
                            type="button"
                            onClick={() => setSelectedChapterId('__all__')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                selectedChapterId === '__all__'
                                    ? 'bg-[#f97316] text-[#09090b]'
                                    : 'bg-[#1b1b20] text-[#d4d4dc] hover:bg-[#27272e]'
                            }`}
                        >
                            Alle
                        </button>
                        {chapters.map((ch) => (
                            <button
                                key={ch.id}
                                type="button"
                                onClick={() => setSelectedChapterId(ch.id)}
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

                {/* Thumbnail Grid */}
                <div className="setup-scroll overflow-y-auto flex-1 py-4 pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 content-start">
                    {visibleEntries.map(({ slide, index }) => {
                        const isActive = index === currentIndex;
                        const durationText =
                            slide.type === 'video'
                                ? formatShortDuration(videoDurations[slide.slideKey] ?? slide.durationSec)
                                : '';

                        const rotation = mediaRotations[slide.slideKey] ?? 0;
                        const isQuarterTurn = rotation === 90 || rotation === 270;
                        const thumbStyle =
                            rotation !== 0
                                ? {
                                      transform: `rotate(${rotation}deg)${isQuarterTurn ? ' scale(1.78)' : ''}`,
                                  }
                                : undefined;

                        return (
                            <div
                                key={`${slide.slideKey}-${index}`}
                                role="button"
                                tabIndex={0}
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
                                className={`group relative aspect-video rounded-xl overflow-hidden text-left border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f97316] ${
                                    isActive
                                        ? 'border-[#f97316] ring-2 ring-[#f97316]/60'
                                        : 'border-[#2a2a30] hover:border-[#52525e]'
                                } bg-[#141416]`}
                            >
                                {slide.type === 'image' && slide.url ? (
                                    <img
                                        src={slide.url}
                                        alt={slide.name || 'Foto'}
                                        loading="lazy"
                                        referrerPolicy="no-referrer"
                                        style={thumbStyle}
                                        className="w-full h-full object-cover transition-transform duration-300"
                                    />
                                ) : slide.type === 'video' ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#19191f] px-3 text-center">
                                        <FilmStrip size={26} weight="duotone" className="text-[#f97316]" />
                                        <span className="text-[11px] font-medium text-[#e4e4e7] truncate max-w-full">
                                            {slide.name ? cleanFilenameTitle(slide.name, captionStripPrefix) : 'Video'}
                                        </span>
                                        {durationText && (
                                            <span className="text-[10px] text-[#a1a1aa] tabular-nums">
                                                {durationText}
                                            </span>
                                        )}
                                    </div>
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#16161b] px-3 text-center">
                                        {slide.type === 'intro' ? (
                                            <Sparkle size={22} weight="duotone" className="text-[#f97316]" />
                                        ) : slide.type === 'outro' ? (
                                            <Flag size={22} weight="duotone" className="text-[#f97316]" />
                                        ) : (
                                            <Stack size={22} weight="duotone" className="text-[#a1a1aa]" />
                                        )}
                                        <span className="text-xs font-semibold text-white truncate max-w-full">
                                            {slide.title || slide.themeTitle}
                                        </span>
                                        <span className="text-[10px] text-[#8e8e98]">
                                            {slide.type === 'intro'
                                                ? 'Intro'
                                                : slide.type === 'outro'
                                                    ? 'Outro'
                                                    : 'Kapitel'}
                                        </span>
                                    </div>
                                )}

                                {/* Subtle bottom gradient caption */}
                                {slide.type === 'image' && (
                                    <div className="absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end justify-between gap-1">
                                        <span className="text-[11px] text-white/90 truncate">
                                            {slide.name
                                                ? cleanFilenameTitle(slide.name, captionStripPrefix)
                                                : slide.themeTitle}
                                        </span>
                                        <span className="text-[10px] text-white/70 tabular-nums shrink-0">
                                            {slide.mediaNumber}
                                        </span>
                                    </div>
                                )}

                                {(slide.type === 'image' || slide.type === 'video') && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onRotateMediaKey(slide.slideKey);
                                        }}
                                        title="Um 90° drehen"
                                        aria-label={`${slide.name || 'Medium'} um 90 Grad drehen`}
                                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 hover:bg-[#f97316] text-white hover:text-[#09090b] inline-flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                    >
                                        <ArrowClockwise size={14} weight="duotone" />
                                    </button>
                                )}

                                {isActive && (
                                    <div className="absolute top-1.5 left-1.5 bg-[#f97316] text-[#09090b] text-[10px] font-bold px-1.5 py-0.5 rounded">
                                        Aktiv
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
