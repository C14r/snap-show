import { useMemo } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import {
    DEFAULT_TITLE_STYLE_COLORS,
    MediaDesignPreset,
    PlayerSettings,
    TitleDesignPreset,
    TitleFontStyle,
} from '@/types/player';
import {
    BUILTIN_MEDIA_PRESETS,
    BUILTIN_TITLE_PRESETS,
    TAILWIND_ACCENT_COLORS,
    TAILWIND_TEXT_COLORS,
    TITLE_FONT_OPTIONS,
    findMatchingMediaPresetId,
    findMatchingTitlePresetId,
    getActiveTitleColors,
    getTitleFontConfig,
} from '@/utils/designPresets';
import {
    translateFontLabel,
    translatePresetName,
    translateTitleStyleLabel,
    useI18n,
} from '@/i18n';
import { ColorSwatchGroup, PresetCard } from '@/components/design/ColorSwatchGroup';
import { MediaMiniPreview, TitleMiniPreview } from '@/components/design/PresetMiniPreviews';

interface DesignPresetsPanelProps {
    settings: PlayerSettings;
    onSelectTitlePreset: (preset: TitleDesignPreset) => void;
    onUpdateTitleFont: (font: TitleFontStyle) => void;
    onToggleShowSlideCategory: (enabled: boolean) => void;
    onUpdateActiveTitleColors: (patch: { accentColor?: string; textColor?: string }) => void;
    onResetActiveTitleColors: () => void;
    onSelectMediaPreset: (preset: MediaDesignPreset) => void;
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
    const { lang, m, fmt } = useI18n();
    const activeTitlePresetId = useMemo(
        () => findMatchingTitlePresetId(settings),
        [settings]
    );
    const activeMediaPresetId = useMemo(
        () => findMatchingMediaPresetId(settings),
        [settings]
    );

    const activeTitlePreset = BUILTIN_TITLE_PRESETS.find((p) => p.id === activeTitlePresetId);
    const activeMediaPreset = BUILTIN_MEDIA_PRESETS.find((p) => p.id === activeMediaPresetId);
    const activeTitlePresetName = activeTitlePreset
        ? translatePresetName(activeTitlePreset.id, activeTitlePreset.name, lang)
        : m.common.custom;
    const activeMediaPresetName = activeMediaPreset
        ? translatePresetName(activeMediaPreset.id, activeMediaPreset.name, lang)
        : m.common.custom;

    const categoryPosLabel =
        settings.titleStyle === 'accent'
            ? m.design.posTopLeft
            : settings.titleStyle === 'background'
              ? m.design.posBottomLeft
              : m.design.posBottomRight;
    const activeTitleStyleLabel = translateTitleStyleLabel(settings.titleStyle, lang);

    const activeFontConfig = getTitleFontConfig(settings.titleFont);
    const activeColors = getActiveTitleColors(settings);
    const defaultColors = DEFAULT_TITLE_STYLE_COLORS[settings.titleStyle];
    const hasCustomColors =
        activeColors.accentColor.toLowerCase() !== defaultColors.accentColor.toLowerCase() ||
        activeColors.textColor.toLowerCase() !== defaultColors.textColor.toLowerCase();

    return (
        <div className="md:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* 1. Titles & Chapters */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.design.titleSection}
                    </h3>
                    <span className="text-xs text-[#a1a1aa] truncate">
                        {activeTitlePresetName}
                    </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                    {BUILTIN_TITLE_PRESETS.map((preset) => {
                        const styleColors =
                            settings.titleStyleColors?.[preset.titleStyle] ??
                            DEFAULT_TITLE_STYLE_COLORS[preset.titleStyle];
                        return (
                            <PresetCard
                                key={preset.id}
                                name={translatePresetName(preset.id, preset.name, lang)}
                                isActive={preset.id === activeTitlePresetId}
                                onSelect={() => onSelectTitlePreset(preset)}
                                preview={
                                    <TitleMiniPreview
                                        preset={preset}
                                        accentColor={styleColors.accentColor}
                                        textColor={styleColors.textColor}
                                        fontConfig={activeFontConfig}
                                        previewTitle={m.design.previewTitle}
                                        previewCount={m.design.previewCount}
                                        previewChapter={m.design.previewChapter}
                                    />
                                }
                            />
                        );
                    })}
                </div>

                {/* Global Title Font Picker */}
                <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-2">
                    <span className="text-xs font-medium text-[#a1a1aa]">{m.design.fontLabel}</span>
                    <div
                        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                        role="radiogroup"
                        aria-label={m.design.fontAria}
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
                                        {translateFontLabel(font.id, lang)}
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
                            {fmt(m.design.colorsFor, { style: activeTitleStyleLabel })}
                        </span>
                        {hasCustomColors && (
                            <button
                                type="button"
                                onClick={onResetActiveTitleColors}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <ArrowCounterClockwiseIcon size={12} weight="duotone" />
                                {m.common.reset}
                            </button>
                        )}
                    </div>

                    <ColorSwatchGroup
                        label={m.design.accentColor}
                        ariaTemplate={m.design.accentColorAria}
                        swatches={TAILWIND_ACCENT_COLORS}
                        activeHex={activeColors.accentColor}
                        ringColorClass="ring-white"
                        lang={lang}
                        fmt={fmt}
                        onSelect={(accentColor) => onUpdateActiveTitleColors({ accentColor })}
                    />

                    <ColorSwatchGroup
                        label={m.design.textColor}
                        ariaTemplate={m.design.textColorAria}
                        swatches={TAILWIND_TEXT_COLORS}
                        activeHex={activeColors.textColor}
                        ringColorClass="ring-[#f97316]"
                        bordered
                        lang={lang}
                        fmt={fmt}
                        onSelect={(textColor) => onUpdateActiveTitleColors({ textColor })}
                    />
                </div>

                {/* Small category label toggle */}
                <label className="pt-3 border-t border-[#2a2a30] flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                    <span className="flex flex-col">
                        <span>{m.design.showSlideCategory}</span>
                        <span className="text-[11px] text-[#8e8e98]">
                            {fmt(m.design.categoryPosition, {
                                style: activeTitleStyleLabel,
                                pos: categoryPosLabel,
                            })}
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

            {/* 2. Photos & Videos */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.design.mediaSection}
                    </h3>
                    <span className="text-xs text-[#a1a1aa] truncate">
                        {activeMediaPresetName}
                    </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                    {BUILTIN_MEDIA_PRESETS.map((preset) => (
                        <PresetCard
                            key={preset.id}
                            name={translatePresetName(preset.id, preset.name, lang)}
                            isActive={preset.id === activeMediaPresetId}
                            onSelect={() => onSelectMediaPreset(preset)}
                            preview={
                                <MediaMiniPreview
                                    preset={preset}
                                    showSlideCategory={settings.showSlideCategory}
                                    titleStyle={settings.titleStyle}
                                    accentColor={activeColors.accentColor}
                                    textColor={activeColors.textColor}
                                />
                            }
                        />
                    ))}
                </div>

                <p className="text-xs text-[#8e8e98] pt-3 border-t border-[#2a2a30] leading-relaxed mt-auto">
                    <strong className="font-medium text-[#c4c4cc]">{m.design.mediaHelpCinema}</strong>
                    {m.design.mediaHelpCinemaDesc}
                    <strong className="font-medium text-[#c4c4cc]">{m.design.mediaHelpBlack}</strong>
                    {m.design.mediaHelpBlackDesc}
                    <strong className="font-medium text-[#c4c4cc]">{m.design.mediaHelpGallery}</strong>
                    {m.design.mediaHelpGalleryDesc}
                </p>
            </section>
        </div>
    );
}
