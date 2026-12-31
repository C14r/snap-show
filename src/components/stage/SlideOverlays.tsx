import { TitleStyleColorConfig } from '@/types/player';
import { TitleFontOption, hexToRgba } from '@/utils/designPresets';

interface SlideOverlaysProps {
    themeTitle: string;
    cleanedFilename: string;
    exifDate: string;
    cornerInsetPct: number;
    titleFontConfig: TitleFontOption;
    titleColors: TitleStyleColorConfig;
    showCaption: boolean;
    showBottomCaptionChapter: boolean;
    showCategoryInTopLeft: boolean;
    showCategoryInBottomLeft: boolean;
    showCategoryInBottomRight: boolean;
}

export function SlideOverlays({
    themeTitle,
    cleanedFilename,
    exifDate,
    cornerInsetPct,
    titleFontConfig,
    titleColors,
    showCaption,
    showBottomCaptionChapter,
    showCategoryInTopLeft,
    showCategoryInBottomLeft,
    showCategoryInBottomRight,
}: SlideOverlaysProps) {
    const showBottomOverlay =
        (showCaption || Boolean(exifDate) || showCategoryInBottomLeft) &&
        (Boolean(cleanedFilename) || Boolean(exifDate) || showCategoryInBottomLeft);

    return (
        <>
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
                        {themeTitle}
                    </div>
                    <div
                        className="w-8 h-[2px] rounded-full mt-1.5"
                        style={{ backgroundColor: titleColors.accentColor }}
                        aria-hidden="true"
                    />
                </div>
            )}

            {showBottomOverlay && (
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
                                {themeTitle}
                            </div>
                        )}
                        {showBottomCaptionChapter && (
                            <div className="text-xs md:text-sm font-medium text-[#d4d4dc] tracking-wide mb-0.5">
                                {themeTitle}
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
                        {themeTitle}
                    </div>
                </div>
            )}
        </>
    );
}
