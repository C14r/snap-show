import { useMemo } from 'react';
import { ArrowCounterClockwise, Check, CheckCircle } from '@phosphor-icons/react';
import {
    DEFAULT_TITLE_STYLE_COLORS,
    MediaDesignPreset,
    PlayerSettings,
    TitleDesignPreset,
    TitleFontStyle,
} from '../types/player';
import {
    BUILTIN_MEDIA_PRESETS,
    BUILTIN_TITLE_PRESETS,
    TAILWIND_ACCENT_COLORS,
    TAILWIND_TEXT_COLORS,
    TITLE_FONT_OPTIONS,
    TitleFontOption,
    findMatchingMediaPresetId,
    findMatchingTitlePresetId,
    getActiveTitleColors,
    getTitleFontConfig,
    getTitleStyleLabel,
    hexToRgba,
} from '../utils/designPresets';

interface DesignPresetsPanelProps {
    settings: PlayerSettings;
    onSelectTitlePreset: (preset: TitleDesignPreset) => void;
    onUpdateTitleFont: (font: TitleFontStyle) => void;
    onToggleShowSlideCategory: (enabled: boolean) => void;
    onUpdateActiveTitleColors: (patch: { accentColor?: string; textColor?: string }) => void;
    onResetActiveTitleColors: () => void;
    onSelectMediaPreset: (preset: MediaDesignPreset) => void;
}

function getCategoryPositionLabel(style: PlayerSettings['titleStyle']): string {
    switch (style) {
        case 'accent':
            return 'oben links';
        case 'background':
            return 'unten links';
        case 'minimal':
            return 'unten rechts';
    }
}

function TitleMiniPreview({
    preset,
    accentColor,
    textColor,
    fontConfig,
}: {
    preset: TitleDesignPreset;
    accentColor: string;
    textColor: string;
    fontConfig: TitleFontOption;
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
                    Sommer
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
                    {preset.titleCount ? '24 Fotos' : 'Kapitel 1'}
                </span>
            </div>
        </div>
    );
}

function MediaMiniPreview({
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

export function DesignPresetsPanel({
    settings,
    onSelectTitlePreset,
    onUpdateTitleFont,
    onToggleShowSlideCategory,
    onUpdateActiveTitleColors,
    onResetActiveTitleColors,
    onSelectMediaPreset,
}: DesignPresetsPanelProps) {
    const activeTitlePresetId = useMemo(
        () => findMatchingTitlePresetId(settings),
        [settings]
    );
    const activeMediaPresetId = useMemo(
        () => findMatchingMediaPresetId(settings),
        [settings]
    );

    const activeTitlePresetName =
        BUILTIN_TITLE_PRESETS.find((p) => p.id === activeTitlePresetId)?.name ?? 'Angepasst';
    const activeMediaPresetName =
        BUILTIN_MEDIA_PRESETS.find((p) => p.id === activeMediaPresetId)?.name ?? 'Angepasst';

    const activeFontConfig = getTitleFontConfig(settings.titleFont);
    const activeColors = getActiveTitleColors(settings);
    const defaultColors = DEFAULT_TITLE_STYLE_COLORS[settings.titleStyle];
    const hasCustomColors =
        activeColors.accentColor.toLowerCase() !== defaultColors.accentColor.toLowerCase() ||
        activeColors.textColor.toLowerCase() !== defaultColors.textColor.toLowerCase();

    return (
        <div className="md:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* 1. Titel & Kapitel */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        Titel &amp; Kapitel
                    </h3>
                    <span className="text-xs text-[#a1a1aa] truncate">
                        {activeTitlePresetName}
                    </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                    {BUILTIN_TITLE_PRESETS.map((preset) => {
                        const isActive = preset.id === activeTitlePresetId;
                        const styleColors =
                            settings.titleStyleColors?.[preset.titleStyle] ??
                            DEFAULT_TITLE_STYLE_COLORS[preset.titleStyle];
                        return (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => onSelectTitlePreset(preset)}
                                aria-pressed={isActive}
                                className={`p-2 rounded-lg border flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                    isActive
                                        ? 'border-[#f97316] bg-[#231d19]'
                                        : 'border-[#2a2a30] bg-[#141416] hover:border-[#3c3c46]'
                                }`}
                            >
                                <TitleMiniPreview
                                    preset={preset}
                                    accentColor={styleColors.accentColor}
                                    textColor={styleColors.textColor}
                                    fontConfig={activeFontConfig}
                                />
                                <div className="flex items-center justify-between gap-1 min-w-0">
                                    <span className="text-xs font-medium text-[#f4f4f5] truncate">
                                        {preset.name}
                                    </span>
                                    {isActive && (
                                        <CheckCircle
                                            size={13}
                                            weight="duotone"
                                            className="text-[#f97316] shrink-0"
                                        />
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Global Title Font Picker */}
                <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-2">
                    <span className="text-xs font-medium text-[#a1a1aa]">Schriftart</span>
                    <div
                        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                        role="radiogroup"
                        aria-label="Schriftart für Titel und Kategorie"
                    >
                        {TITLE_FONT_OPTIONS.map((font) => {
                            const selected = (settings.titleFont ?? 'modern') === font.id;
                            return (
                                <button
                                    key={font.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    onClick={() => onUpdateTitleFont(font.id)}
                                    className={`px-2 py-2 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer min-w-0 ${
                                        selected
                                            ? 'border-[#f97316] bg-[#231d19] text-[#f4f4f5]'
                                            : 'border-[#2a2a30] bg-[#141416] text-[#c4c4cc] hover:border-[#3c3c46] hover:text-white'
                                    }`}
                                >
                                    <span
                                        className="text-base leading-tight"
                                        style={{
                                            fontFamily: font.family,
                                            fontWeight: font.fontWeight,
                                            letterSpacing: font.letterSpacing,
                                        }}
                                    >
                                        Aa
                                    </span>
                                    <span className="text-[11px] truncate max-w-full">
                                        {font.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Tailwind CSS color swatches per active title style */}
                <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#a1a1aa]">
                            Farben für „{getTitleStyleLabel(settings.titleStyle)}“
                        </span>
                        {hasCustomColors && (
                            <button
                                type="button"
                                onClick={onResetActiveTitleColors}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <ArrowCounterClockwise size={12} weight="duotone" />
                                Zurücksetzen
                            </button>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] text-[#8e8e98]">Akzentfarbe</span>
                        <div className="flex items-center gap-1.5 flex-wrap" role="radiogroup" aria-label="Akzentfarbe">
                            {TAILWIND_ACCENT_COLORS.map((swatch) => {
                                const selected =
                                    activeColors.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                                return (
                                    <button
                                        key={swatch.token}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        aria-label={`Akzentfarbe ${swatch.name}`}
                                        title={swatch.name}
                                        onClick={() => onUpdateActiveTitleColors({ accentColor: swatch.hex })}
                                        style={{ backgroundColor: swatch.hex }}
                                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-transform cursor-pointer ${
                                            selected
                                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1b1b20] scale-105'
                                                : 'opacity-85 hover:opacity-100 hover:scale-105'
                                        }`}
                                    >
                                        {selected && (
                                            <Check size={12} weight="bold" className="text-[#09090b]" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] text-[#8e8e98]">Textfarbe</span>
                        <div className="flex items-center gap-1.5 flex-wrap" role="radiogroup" aria-label="Textfarbe">
                            {TAILWIND_TEXT_COLORS.map((swatch) => {
                                const selected =
                                    activeColors.textColor.toLowerCase() === swatch.hex.toLowerCase();
                                return (
                                    <button
                                        key={swatch.token}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        aria-label={`Textfarbe ${swatch.name}`}
                                        title={swatch.name}
                                        onClick={() => onUpdateActiveTitleColors({ textColor: swatch.hex })}
                                        style={{ backgroundColor: swatch.hex }}
                                        className={`w-6 h-6 rounded-full border border-white/15 inline-flex items-center justify-center transition-transform cursor-pointer ${
                                            selected
                                                ? 'ring-2 ring-[#f97316] ring-offset-2 ring-offset-[#1b1b20] scale-105'
                                                : 'opacity-85 hover:opacity-100 hover:scale-105'
                                        }`}
                                    >
                                        {selected && (
                                            <Check size={12} weight="bold" className="text-[#09090b]" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Small category label toggle */}
                <label className="pt-3 border-t border-[#2a2a30] flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                    <span className="flex flex-col">
                        <span>Kategorie auf allen Bildern &amp; Videos anzeigen</span>
                        <span className="text-[11px] text-[#8e8e98]">
                            Position für „{getTitleStyleLabel(settings.titleStyle)}“: {getCategoryPositionLabel(settings.titleStyle)}
                        </span>
                    </span>
                    <input
                        type="checkbox"
                        checked={settings.showSlideCategory}
                        onChange={(e) => onToggleShowSlideCategory(e.target.checked)}
                        className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                    />
                </label>
            </section>

            {/* 2. Bilder & Videos */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        Bilder &amp; Videos
                    </h3>
                    <span className="text-xs text-[#a1a1aa] truncate">
                        {activeMediaPresetName}
                    </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                    {BUILTIN_MEDIA_PRESETS.map((preset) => {
                        const isActive = preset.id === activeMediaPresetId;
                        return (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => onSelectMediaPreset(preset)}
                                aria-pressed={isActive}
                                className={`p-2 rounded-lg border flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                                    isActive
                                        ? 'border-[#f97316] bg-[#231d19]'
                                        : 'border-[#2a2a30] bg-[#141416] hover:border-[#3c3c46]'
                                }`}
                            >
                                <MediaMiniPreview
                                    preset={preset}
                                    showSlideCategory={settings.showSlideCategory}
                                    titleStyle={settings.titleStyle}
                                    accentColor={activeColors.accentColor}
                                    textColor={activeColors.textColor}
                                />
                                <div className="flex items-center justify-between gap-1 min-w-0">
                                    <span className="text-xs font-medium text-[#f4f4f5] truncate">
                                        {preset.name}
                                    </span>
                                    {isActive && (
                                        <CheckCircle
                                            size={13}
                                            weight="duotone"
                                            className="text-[#f97316] shrink-0"
                                        />
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <p className="text-xs text-[#8e8e98] pt-3 border-t border-[#2a2a30] leading-relaxed mt-auto">
                    <strong className="font-medium text-[#c4c4cc]">Kino-Blur</strong> mit weichem Hintergrund &amp; sanftem Zoom,{' '}
                    <strong className="font-medium text-[#c4c4cc]">Schwarz pur</strong> ruhig &amp; ablenkungsfrei,{' '}
                    <strong className="font-medium text-[#c4c4cc]">Galerie-Rahmen</strong> im hellen Passepartout.
                </p>
            </section>
        </div>
    );
}
