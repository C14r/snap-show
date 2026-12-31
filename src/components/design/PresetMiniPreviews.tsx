import { MediaDesignPreset, PlayerSettings, TitleDesignPreset } from '@/types/player';
import { TitleFontOption, hexToRgba } from '@/utils/designPresets';

export function TitleMiniPreview({
    preset,
    accentColor,
    textColor,
    fontConfig,
    previewTitle,
    previewCount,
    previewChapter,
}: {
    preset: TitleDesignPreset;
    accentColor: string;
    textColor: string;
    fontConfig: TitleFontOption;
    previewTitle: string;
    previewCount: string;
    previewChapter: string;
}) {
    const isBg = preset.titleStyle === 'background';
    const isAccent = preset.titleStyle === 'accent';

    return (
        <div className="relative w-full aspect-video rounded-md overflow-hidden bg-[#09090b] flex flex-col items-center justify-center px-2.5 select-none">
            {isBg && (
                <>
                    <div
                        className="absolute inset-0"
                        style={{
                            background:
                                'radial-gradient(circle at 28% 35%, rgba(251,191,36,0.32), transparent 62%), radial-gradient(circle at 75% 68%, rgba(59,130,246,0.28), transparent 65%), linear-gradient(135deg, #27272a 0%, #18181b 100%)',
                        }}
                    />
                    <div className="absolute inset-0 bg-black/38" />
                </>
            )}
            <div className="relative z-10 flex flex-col items-center gap-1 max-w-full">
                <span
                    className="text-[12px] leading-none truncate"
                    style={{
                        color: textColor,
                        fontFamily: fontConfig.family,
                        fontWeight: fontConfig.fontWeight,
                        letterSpacing: fontConfig.letterSpacing,
                    }}
                >
                    {previewTitle}
                </span>
                {isAccent && (
                    <span
                        className="w-6 h-[2px] rounded-full transition-colors"
                        style={{ backgroundColor: accentColor }}
                        aria-hidden="true"
                    />
                )}
                <span
                    className="text-[8px] leading-none truncate"
                    style={{ color: hexToRgba(textColor, 0.72) }}
                >
                    {preset.titleCount ? previewCount : previewChapter}
                </span>
            </div>
        </div>
    );
}

export function MediaMiniPreview({
    preset,
    showSlideCategory,
    titleStyle,
    accentColor,
    textColor,
}: {
    preset: MediaDesignPreset;
    showSlideCategory: boolean;
    titleStyle: PlayerSettings['titleStyle'];
    accentColor: string;
    textColor: string;
}) {
    const isGallery = preset.mediaFrame === 'gallery';
    const isBlur = preset.portraitMode === 'blur';

    return (
        <div className="relative w-full aspect-video rounded-md overflow-hidden bg-[#09090b] flex items-center justify-center select-none">
            {isBlur && (
                <div
                    className="absolute inset-0 scale-125 blur-[7px] opacity-80"
                    style={{
                        background:
                            'radial-gradient(circle at 22% 35%, #f97316 0%, transparent 56%), radial-gradient(circle at 78% 68%, #38bdf8 0%, transparent 58%), #18181b',
                    }}
                    aria-hidden="true"
                />
            )}
            <div
                className={
                    isGallery
                        ? 'relative z-10 w-[56%] h-[76%] bg-[#f4f4f1] p-[3.5px] shadow-[0_6px_18px_rgba(0,0,0,0.85)] flex'
                        : 'relative z-10 w-[56%] h-[84%] flex overflow-hidden rounded-[1px]'
                }
            >
                <div
                    className="relative w-full h-full overflow-hidden"
                    style={{
                        background:
                            'linear-gradient(160deg, #334155 0%, #64748b 42%, #f59e0b 80%, #1e293b 100%)',
                    }}
                >
                    <div
                        className="absolute top-[22%] right-[22%] w-[7px] h-[7px] rounded-full bg-[#fef3c7]/90"
                        aria-hidden="true"
                    />
                    <div
                        className="absolute bottom-0 inset-x-0 h-[36%]"
                        style={{
                            clipPath: 'polygon(0 100%, 28% 30%, 58% 68%, 82% 18%, 100% 60%, 100% 100%)',
                            backgroundColor: 'rgba(9, 9, 11, 0.58)',
                        }}
                        aria-hidden="true"
                    />
                </div>
            </div>

            {showSlideCategory && titleStyle === 'accent' && (
                <div className="absolute top-1.5 left-2 z-20 flex flex-col gap-[2px]" aria-hidden="true">
                    <span className="w-6 h-[2px] rounded-full" style={{ backgroundColor: textColor, opacity: 0.9 }} />
                    <span className="w-3.5 h-[1.5px] rounded-full" style={{ backgroundColor: accentColor }} />
                </div>
            )}
            {showSlideCategory && titleStyle === 'background' && (
                <div className="absolute bottom-1.5 left-2 z-20 flex flex-col gap-[2px]" aria-hidden="true">
                    <span className="w-6 h-[2px] rounded-full" style={{ backgroundColor: accentColor, opacity: 0.95 }} />
                </div>
            )}
            {showSlideCategory && titleStyle === 'minimal' && (
                <div className="absolute bottom-1.5 right-2 z-20" aria-hidden="true">
                    <span className="block w-6 h-[2px] rounded-full" style={{ backgroundColor: textColor, opacity: 0.72 }} />
                </div>
            )}
        </div>
    );
}
