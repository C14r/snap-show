import { useEffect, useMemo, useRef, useState } from 'react';
import {
    FilmStripIcon,
    GlobeHemisphereWestIcon,
    MagnifyingGlassIcon,
    NotePencilIcon,
    PlayIcon,
    RowsIcon,
    SquaresFourIcon,
    StarIcon,
    TextTIcon,
    XIcon,
} from '@phosphor-icons/react';
import { Messages } from '@/i18n';
import { PresenterChapterItem, PresenterOutlineSlide } from '@/utils/presenterChannel';

interface PresenterSlideStripProps {
    outlineSlides: PresenterOutlineSlide[];
    chapters: PresenterChapterItem[];
    currentIndex: number;
    labels: Messages['presenter'];
    onSelectSlide: (index: number) => void;
}

function getSlideShortLabel(slide: PresenterOutlineSlide, labels: Messages['presenter']): string {
    if (slide.type === 'intro') return slide.title || labels.introLabel;
    if (slide.type === 'outro') return slide.title || labels.outroLabel;
    if (slide.type === 'title') return slide.title || slide.themeTitle || labels.chapterLabel;
    if (slide.type === 'map') return slide.title || labels.mapLabel;
    return slide.name || slide.themeTitle || labels.slideFallback;
}

export function PresenterSlideStrip({
    outlineSlides,
    chapters,
    currentIndex,
    labels,
    onSelectSlide,
}: PresenterSlideStripProps) {
    const [selectedThemeId, setSelectedThemeId] = useState<string>('__all__');
    const [query, setQuery] = useState<string>('');
    const [gridExpanded, setGridExpanded] = useState<boolean>(false);
    const activeTileRef = useRef<HTMLButtonElement | null>(null);

    const normalizedQuery = query.trim().toLowerCase();

    const filteredSlides = useMemo(() => {
        return outlineSlides.filter((slide) => {
            if (selectedThemeId !== '__all__' && slide.themeId !== selectedThemeId) {
                return false;
            }
            if (normalizedQuery) {
                const hay = [slide.title, slide.name, slide.themeTitle]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(normalizedQuery)) return false;
            }
            return true;
        });
    }, [outlineSlides, selectedThemeId, normalizedQuery]);

    // Auto-scroll active slide into view inside the compact horizontal filmstrip
    useEffect(() => {
        if (gridExpanded || normalizedQuery || selectedThemeId !== '__all__') return;
        activeTileRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'center',
        });
    }, [currentIndex, gridExpanded, normalizedQuery, selectedThemeId]);

    const activeThemeId =
        currentIndex >= 0 && currentIndex < outlineSlides.length
            ? outlineSlides[currentIndex].themeId
            : '';

    const hasFilters = selectedThemeId !== '__all__' || normalizedQuery.length > 0;

    return (
        <section
            aria-label={labels.stripLabel}
            className="border-t border-[#2a2a30] bg-[#0e0e11] px-4 md:px-6 py-3 flex flex-col gap-2.5 shrink-0"
        >
            {/* Chapter filter bar + search + filmstrip/grid switch */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5">
                    <button
                        type="button"
                        onClick={() => setSelectedThemeId('__all__')}
                        className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            selectedThemeId === '__all__'
                                ? 'bg-[#f97316] text-[#09090b] font-semibold'
                                : 'bg-[#1b1b20] hover:bg-[#27272e] text-[#d4d4dc] border border-[#2a2a30]'
                        }`}
                    >
                        {labels.allChapters} · {outlineSlides.length}
                    </button>

                    {chapters.map((chapter) => {
                        const isSelected = selectedThemeId === chapter.themeId;
                        const containsActive = activeThemeId === chapter.themeId;
                        return (
                            <button
                                key={chapter.themeId}
                                type="button"
                                onClick={() => setSelectedThemeId(chapter.themeId)}
                                className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums border ${
                                    isSelected
                                        ? 'bg-[#f97316] border-[#f97316] text-[#09090b] font-semibold'
                                        : containsActive
                                          ? 'bg-[#f97316]/14 border-[#f97316]/45 text-[#fb923c] hover:bg-[#f97316]/22'
                                          : 'bg-[#1b1b20] border-[#2a2a30] text-[#d4d4dc] hover:bg-[#27272e]'
                                }`}
                            >
                                <span className="truncate max-w-[160px] inline-block align-bottom">
                                    {chapter.themeTitle}
                                </span>
                                <span className={isSelected ? 'opacity-75 ml-1.5' : 'text-[#8e8e98] ml-1.5'}>
                                    {chapter.count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <div className="relative flex items-center">
                        <MagnifyingGlassIcon
                            size={14}
                            weight="duotone"
                            className="absolute left-2.5 text-[#7c7c86] pointer-events-none"
                        />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={labels.searchPlaceholder}
                            aria-label={labels.searchPlaceholder}
                            className="h-8 w-40 sm:w-48 pl-8 pr-7 rounded-md bg-[#141416] border border-[#2a2a30] text-xs text-[#f4f4f5] placeholder:text-[#63636e] focus:outline-none focus:border-[#f97316] transition-colors"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                aria-label={labels.clearSearch}
                                className="absolute right-1.5 w-5 h-5 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white cursor-pointer"
                            >
                                <XIcon size={12} weight="bold" />
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setGridExpanded((prev) => !prev)}
                        aria-pressed={gridExpanded}
                        className="h-8 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#e4e4e7] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                        {gridExpanded ? (
                            <>
                                <RowsIcon size={14} weight="duotone" />
                                <span className="hidden sm:inline">{labels.collapseGrid}</span>
                            </>
                        ) : (
                            <>
                                <SquaresFourIcon size={14} weight="duotone" />
                                <span className="hidden sm:inline">{labels.expandGrid}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Slides filmstrip or expanded grid */}
            {filteredSlides.length === 0 ? (
                <div className="h-[88px] flex items-center justify-center gap-3 text-xs text-[#8e8e98] border border-dashed border-[#2a2a30] rounded-lg px-4">
                    <span>{labels.noSlidesMatch}</span>
                    {hasFilters && (
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedThemeId('__all__');
                                setQuery('');
                            }}
                            className="text-[#fb923c] hover:text-[#fdba74] font-medium underline underline-offset-2 cursor-pointer whitespace-nowrap"
                        >
                            {labels.resetFilter}
                        </button>
                    )}
                </div>
            ) : (
                <div
                    className={
                        gridExpanded
                            ? 'grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10 gap-2 max-h-[260px] overflow-y-auto setup-scroll pr-1'
                            : 'flex items-stretch gap-2 overflow-x-auto pb-1 setup-scroll'
                    }
                >
                    {filteredSlides.map((slide) => {
                        const isActive = slide.index === currentIndex;
                        const label = getSlideShortLabel(slide, labels);
                        const thumbUrl = slide.type === 'image' ? slide.url : slide.bgUrl;
                        const rotationStyle: React.CSSProperties | undefined =
                            slide.rotation !== 0
                                ? { transform: `rotate(${slide.rotation}deg)` }
                                : undefined;

                        return (
                            <button
                                key={slide.slideKey}
                                ref={isActive ? activeTileRef : undefined}
                                type="button"
                                onClick={() => onSelectSlide(slide.index)}
                                title={`${slide.index + 1}. ${label}${slide.themeTitle ? ` · ${slide.themeTitle}` : ''}`}
                                className={`group relative rounded-lg overflow-hidden bg-[#141416] text-left transition-all cursor-pointer flex flex-col shrink-0 ${
                                    gridExpanded ? 'w-full' : 'w-[126px] sm:w-[134px]'
                                } border ${
                                    isActive
                                        ? 'border-[#f97316] ring-1 ring-[#f97316]/60'
                                        : 'border-[#2a2a30] hover:border-[#52525b]'
                                }`}
                            >
                                <div className="relative w-full aspect-video bg-[#09090b] flex items-center justify-center overflow-hidden">
                                    {thumbUrl ? (
                                        <img
                                            src={thumbUrl}
                                            alt={label}
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover"
                                            style={rotationStyle}
                                        />
                                    ) : slide.type === 'video' ? (
                                        <FilmStripIcon
                                            size={22}
                                            weight="duotone"
                                            className="text-[#a1a1aa]"
                                        />
                                    ) : slide.type === 'map' ? (
                                        <GlobeHemisphereWestIcon
                                            size={22}
                                            weight="duotone"
                                            className="text-[#fb923c]"
                                        />
                                    ) : (
                                        <TextTIcon
                                            size={20}
                                            weight="duotone"
                                            className="text-[#a1a1aa]"
                                        />
                                    )}

                                    {/* Video indicator */}
                                    {slide.type === 'video' && (
                                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                                            <span className="w-6 h-6 rounded-full bg-black/70 flex items-center justify-center text-white">
                                                <PlayIcon size={12} weight="fill" className="ml-0.5" />
                                            </span>
                                        </div>
                                    )}

                                    {/* Top-left numeric index scrim */}
                                    <span
                                        className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-semibold leading-none ${
                                            isActive
                                                ? 'bg-[#f97316] text-[#09090b]'
                                                : 'bg-black/75 text-[#e4e4e7]'
                                        }`}
                                    >
                                        {slide.index + 1}
                                    </span>

                                    {/* Top-right compact affordance icons for favorite / note */}
                                    {(slide.isFavorite || slide.hasNote) && (
                                        <span className="absolute top-1 right-1 flex items-center gap-0.5 bg-black/75 rounded px-1 py-0.5">
                                            {slide.isFavorite && (
                                                <StarIcon
                                                    size={10}
                                                    weight="fill"
                                                    className="text-[#fb923c]"
                                                />
                                            )}
                                            {slide.hasNote && (
                                                <NotePencilIcon
                                                    size={10}
                                                    weight="bold"
                                                    className="text-[#f4f4f5]"
                                                    aria-label={labels.notesHasContent}
                                                />
                                            )}
                                        </span>
                                    )}
                                </div>

                                <div className="px-2 py-1.5 flex items-center justify-between gap-1 min-w-0 bg-[#141416]">
                                    <span
                                        className={`text-[11px] truncate ${
                                            isActive
                                                ? 'text-[#fb923c] font-semibold'
                                                : 'text-[#d4d4dc] group-hover:text-white'
                                        }`}
                                    >
                                        {label}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
