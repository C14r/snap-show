import { TitleStyle, TitleStyleColorConfig } from '@/types/player';
import { TitleFontOption, hexToRgba } from '@/utils/designPresets';

interface TitleCardSlideProps {
    title: string;
    subtitle?: string;
    eyebrow?: string;
    bgUrl?: string;
    titleStyle: TitleStyle;
    fontConfig: TitleFontOption;
    colors: TitleStyleColorConfig;
    compact?: boolean;
    variant?: 'stage' | 'preview';
}

export function TitleCardSlide({
    title,
    subtitle,
    eyebrow,
    bgUrl,
    titleStyle,
    fontConfig,
    colors,
    compact = false,
    variant = 'stage',
}: TitleCardSlideProps) {
    const isPreview = variant === 'preview';

    return (
        <div
            className={`relative w-full h-full flex flex-col items-center justify-center text-center bg-[#09090b] overflow-hidden ${
                isPreview ? 'px-[8%]' : 'px-[8vw]'
            }`}
        >
            {titleStyle === 'background' && bgUrl && (
                <>
                    <div
                        className={`absolute bg-cover bg-center scale-110 ${
                            isPreview
                                ? '-inset-6 blur-[16px] brightness-[0.28]'
                                : '-inset-8 blur-[24px] brightness-[0.28] saturate-110'
                        }`}
                        style={{ backgroundImage: `url("${bgUrl}")` }}
                    />
                    <div
                        className="absolute inset-0"
                        style={{
                            background: isPreview
                                ? 'radial-gradient(circle at center, rgba(9,9,11,0.3) 0%, rgba(9,9,11,0.88) 100%)'
                                : 'radial-gradient(circle at center, rgba(9,9,11,0.28) 0%, rgba(9,9,11,0.86) 100%)',
                        }}
                    />
                </>
            )}

            <div
                className={`relative z-10 flex flex-col items-center ${
                    isPreview ? 'gap-2 max-w-[90%]' : 'gap-4 max-w-5xl'
                }`}
            >
                {eyebrow && !isPreview && (
                    <p
                        className="text-sm md:text-base font-medium tracking-[0.18em]"
                        style={{
                            color: colors.accentColor,
                            fontFamily: fontConfig.family,
                        }}
                    >
                        {eyebrow}
                    </p>
                )}

                {isPreview && titleStyle === 'accent' && (
                    <span
                        aria-hidden="true"
                        className={`${compact ? 'w-6 h-[2px]' : 'w-12 h-[3px]'} rounded-full`}
                        style={{ backgroundColor: colors.accentColor }}
                    />
                )}

                <h2
                    className={`text-balance ${
                        isPreview
                            ? `font-bold leading-tight ${compact ? 'text-base sm:text-lg' : 'text-2xl sm:text-4xl'}`
                            : 'leading-[1.06]'
                    }`}
                    style={{
                        ...(isPreview ? {} : { fontSize: 'clamp(2.4rem, 6.2vw, 5.6rem)' }),
                        color: colors.textColor,
                        fontFamily: fontConfig.family,
                        fontWeight: fontConfig.fontWeight,
                        letterSpacing: fontConfig.letterSpacing,
                    }}
                >
                    {title}
                </h2>

                {!isPreview && titleStyle === 'accent' && (
                    <div
                        className="w-24 h-1 rounded-full my-1"
                        style={{ backgroundColor: colors.accentColor }}
                        aria-hidden="true"
                    />
                )}

                {subtitle && (
                    <p
                        className={
                            isPreview
                                ? `text-[#a1a1aa] leading-snug ${compact ? 'text-xs line-clamp-1' : 'text-sm sm:text-base line-clamp-2'}`
                                : 'font-normal max-w-2xl leading-relaxed text-balance'
                        }
                        style={
                            isPreview
                                ? undefined
                                : {
                                      fontSize: 'clamp(1.05rem, 2.2vw, 1.55rem)',
                                      color: hexToRgba(colors.textColor, 0.72),
                                  }
                        }
                    >
                        {subtitle}
                    </p>
                )}
            </div>
        </div>
    );
}
