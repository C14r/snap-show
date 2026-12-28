import { formatSecondsForLang, useI18n } from '@/i18n';
import {
    CaptionMode,
    MediaDesignPreset,
    PlayerSettings,
    PortraitMode,
    TitleDesignPreset,
    TransitionStyle,
} from '@/types/player';
import { DesignPresetsPanel } from '@/components/DesignPresetsPanel';
import { RangeField, SelectField, ToggleRow } from '@/components/ui/FormControls';

interface DesignTabProps {
    settings: PlayerSettings;
    onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
    onSelectTitlePreset: (preset: TitleDesignPreset) => void;
    onUpdateActiveTitleColors: (patch: { accentColor?: string; textColor?: string }) => void;
    onResetActiveTitleColors: () => void;
    onSelectMediaPreset: (preset: MediaDesignPreset) => void;
}

export function DesignTab({
    settings,
    onUpdateSettings,
    onSelectTitlePreset,
    onUpdateActiveTitleColors,
    onResetActiveTitleColors,
    onSelectMediaPreset,
}: DesignTabProps) {
    const { lang, m } = useI18n();

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <DesignPresetsPanel
                settings={settings}
                onSelectTitlePreset={onSelectTitlePreset}
                onUpdateTitleFont={(font) => onUpdateSettings({ titleFont: font })}
                onToggleShowSlideCategory={(enabled) =>
                    onUpdateSettings({ showSlideCategory: enabled })
                }
                onUpdateActiveTitleColors={onUpdateActiveTitleColors}
                onResetActiveTitleColors={onResetActiveTitleColors}
                onSelectMediaPreset={onSelectMediaPreset}
            />

            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                    {m.design.transitionsTitle}
                </h3>
                <RangeField
                    id="opt-slide-duration"
                    label={m.design.slideDuration}
                    valueLabel={formatSecondsForLang(settings.slideDuration, lang)}
                    min={2}
                    max={20}
                    step={0.5}
                    value={settings.slideDuration}
                    onChange={(slideDuration) => onUpdateSettings({ slideDuration })}
                />
                <RangeField
                    id="opt-trans-duration"
                    label={m.design.transDuration}
                    valueLabel={formatSecondsForLang(settings.transDuration, lang)}
                    min={0.2}
                    max={3}
                    step={0.1}
                    value={settings.transDuration}
                    onChange={(transDuration) => onUpdateSettings({ transDuration })}
                />
                <SelectField<TransitionStyle>
                    id="opt-trans-style"
                    label={m.design.transStyle}
                    value={settings.transStyle}
                    onChange={(transStyle) => onUpdateSettings({ transStyle })}
                    options={[
                        { value: 'crossfade', label: m.design.transCrossfade },
                        { value: 'zoom', label: m.design.transZoom },
                        { value: 'slide', label: m.design.transSlide },
                        { value: 'cut', label: m.design.transCut },
                    ]}
                />
                <SelectField<PortraitMode>
                    id="opt-portrait-mode"
                    label={m.design.portraitMode}
                    value={settings.portraitMode}
                    onChange={(portraitMode) => onUpdateSettings({ portraitMode })}
                    options={[
                        { value: 'blur', label: m.design.portraitBlur },
                        { value: 'black', label: m.design.portraitBlack },
                    ]}
                />
                <SelectField<CaptionMode>
                    id="opt-caption-mode"
                    label={m.design.captionMode}
                    value={settings.captionMode}
                    onChange={(captionMode) => onUpdateSettings({ captionMode })}
                    options={[
                        { value: 'off', label: m.design.captionOff },
                        { value: 'filename', label: m.design.captionFilename },
                        { value: 'chapter_filename', label: m.design.captionChapterFilename },
                    ]}
                    className="pt-2 border-t border-[#2a2a30]"
                />
                {settings.captionMode !== 'off' && (
                    <ToggleRow
                        label={m.design.captionStripPrefix}
                        checked={settings.captionStripPrefix}
                        onChange={(captionStripPrefix) => onUpdateSettings({ captionStripPrefix })}
                    />
                )}
                <ToggleRow
                    label={m.design.showExifDate}
                    checked={settings.showExifDate}
                    onChange={(showExifDate) => onUpdateSettings({ showExifDate })}
                />
                <ToggleRow
                    label={m.design.kenBurns}
                    checked={settings.kenBurns}
                    onChange={(kenBurns) => onUpdateSettings({ kenBurns })}
                />
            </section>
        </div>
    );
}
