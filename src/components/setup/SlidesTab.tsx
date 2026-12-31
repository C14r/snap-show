import { ShuffleIcon } from '@phosphor-icons/react';
import { formatSecondsForLang, useI18n } from '@/i18n';
import { MediaSortMode, PlayerSettings, SlideShuffleMode } from '@/types/player';
import { RangeField, SelectField, TextField, ToggleRow } from '@/components/ui/FormControls';

export interface GpsDetectionStats {
    chaptersWithGps: number;
    totalActiveChapters: number;
}

interface SlidesTabProps {
    settings: PlayerSettings;
    gpsStats: GpsDetectionStats;
    onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
    onReshuffleSlides: () => void;
}

export function SlidesTab({
    settings,
    gpsStats,
    onUpdateSettings,
    onReshuffleSlides,
}: SlidesTabProps) {
    const { lang, m, fmt } = useI18n();

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {/* Left column: Intro & Chapter title cards */}
            <div className="flex flex-col gap-5">
                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.slides.introTitle}
                    </h3>
                    <ToggleRow
                        label={m.slides.introToggle}
                        checked={settings.introEnabled}
                        onChange={(introEnabled) => onUpdateSettings({ introEnabled })}
                    />
                    <TextField
                        id="opt-intro-title"
                        label={m.slides.mainTitleLabel}
                        value={settings.introTitle}
                        placeholder={m.slides.mainTitlePlaceholder}
                        onChange={(introTitle) => onUpdateSettings({ introTitle })}
                    />
                    <TextField
                        id="opt-intro-subtitle"
                        label={m.slides.subtitleLabel}
                        value={settings.introSubtitle}
                        placeholder={m.slides.introSubtitlePlaceholder}
                        onChange={(introSubtitle) => onUpdateSettings({ introSubtitle })}
                    />
                    <RangeField
                        id="opt-intro-duration"
                        label={m.slides.introDurationLabel}
                        valueLabel={formatSecondsForLang(settings.introDuration, lang)}
                        min={2}
                        max={15}
                        step={0.5}
                        value={settings.introDuration}
                        onChange={(introDuration) => onUpdateSettings({ introDuration })}
                    />
                </section>

                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.slides.chapterTitle}
                    </h3>
                    <ToggleRow
                        label={m.slides.chapterToggle}
                        checked={settings.titleEnabled}
                        onChange={(titleEnabled) => onUpdateSettings({ titleEnabled })}
                    />
                    <RangeField
                        id="opt-title-duration"
                        label={m.slides.chapterDurationLabel}
                        valueLabel={formatSecondsForLang(settings.titleDuration, lang)}
                        min={2}
                        max={10}
                        step={0.5}
                        value={settings.titleDuration}
                        onChange={(titleDuration) => onUpdateSettings({ titleDuration })}
                    />
                    <ToggleRow
                        label={m.slides.chapterCountToggle}
                        checked={settings.titleCount}
                        onChange={(titleCount) => onUpdateSettings({ titleCount })}
                    />
                </section>

                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.slides.routeMapSectionTitle}
                    </h3>
                    <ToggleRow
                        label={m.slides.routeMapToggle}
                        checked={settings.routeMapsEnabled}
                        onChange={(routeMapsEnabled) => onUpdateSettings({ routeMapsEnabled })}
                    />
                    <RangeField
                        id="opt-route-map-duration"
                        label={m.slides.routeMapDurationLabel}
                        valueLabel={formatSecondsForLang(settings.routeMapDuration, lang)}
                        min={3}
                        max={10}
                        step={0.5}
                        value={settings.routeMapDuration}
                        onChange={(routeMapDuration) => onUpdateSettings({ routeMapDuration })}
                    />
                    <ToggleRow
                        label={m.slides.routeMapShowDistance}
                        checked={settings.routeMapShowDistance}
                        onChange={(routeMapShowDistance) =>
                            onUpdateSettings({ routeMapShowDistance })
                        }
                    />
                    {settings.slideShuffle === 'all' && (
                        <p className="text-xs text-[#fbbf24] leading-relaxed">
                            {m.slides.routeMapShuffleNote}
                        </p>
                    )}
                    {gpsStats.totalActiveChapters > 0 && (
                        <p className="text-xs text-[#8e8e98] pt-2 border-t border-[#2a2a30] tabular-nums leading-relaxed">
                            {gpsStats.chaptersWithGps > 0
                                ? fmt(m.slides.routeMapDetected, {
                                      withGps: gpsStats.chaptersWithGps,
                                      total: gpsStats.totalActiveChapters,
                                  })
                                : m.slides.routeMapNone}
                        </p>
                    )}
                </section>
            </div>

            {/* Right column: Outro & Flow */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                    {m.slides.outroSectionTitle}
                </h3>
                <ToggleRow
                    label={m.slides.outroToggle}
                    checked={settings.outroEnabled}
                    onChange={(outroEnabled) => onUpdateSettings({ outroEnabled })}
                />
                <TextField
                    id="opt-outro-title"
                    label={m.slides.outroTitleLabel}
                    value={settings.outroTitle}
                    placeholder={m.slides.outroTitlePlaceholder}
                    onChange={(outroTitle) => onUpdateSettings({ outroTitle })}
                />
                <TextField
                    id="opt-outro-subtitle"
                    label={m.slides.subtitleLabel}
                    value={settings.outroSubtitle}
                    placeholder={m.slides.outroSubtitlePlaceholder}
                    onChange={(outroSubtitle) => onUpdateSettings({ outroSubtitle })}
                />
                <RangeField
                    id="opt-outro-duration"
                    label={m.slides.outroDurationLabel}
                    valueLabel={formatSecondsForLang(settings.outroDuration, lang)}
                    min={2}
                    max={15}
                    step={0.5}
                    value={settings.outroDuration}
                    onChange={(outroDuration) => onUpdateSettings({ outroDuration })}
                />
                <ToggleRow
                    label={m.slides.loopToggle}
                    checked={settings.showLoop}
                    onChange={(showLoop) => onUpdateSettings({ showLoop })}
                    className="pt-2 border-t border-[#2a2a30]"
                />
                {!settings.showLoop && (
                    <ToggleRow
                        label={m.slides.fadeOutToggle}
                        checked={settings.fadeOutOnEnd}
                        onChange={(fadeOutOnEnd) => onUpdateSettings({ fadeOutOnEnd })}
                    />
                )}
                <ToggleRow
                    label={m.slides.standbyToggle}
                    checked={settings.standbyMode}
                    onChange={(standbyMode) => onUpdateSettings({ standbyMode })}
                />
                <SelectField<MediaSortMode>
                    id="opt-media-sort"
                    label={m.slides.sortLabel}
                    value={settings.mediaSort}
                    onChange={(mediaSort) => onUpdateSettings({ mediaSort })}
                    options={[
                        { value: 'name', label: m.slides.sortName },
                        { value: 'date', label: m.slides.sortDate },
                    ]}
                    className="pt-2 border-t border-[#2a2a30]"
                />
                <SelectField<SlideShuffleMode>
                    id="opt-slide-shuffle"
                    label={m.slides.shuffleLabel}
                    value={settings.slideShuffle}
                    onChange={(slideShuffle) => onUpdateSettings({ slideShuffle })}
                    options={[
                        { value: 'off', label: m.slides.shuffleOff },
                        { value: 'theme', label: m.slides.shuffleTheme },
                        { value: 'all', label: m.slides.shuffleAll },
                    ]}
                    action={
                        settings.slideShuffle !== 'off' ? (
                            <button
                                type="button"
                                onClick={onReshuffleSlides}
                                title={m.slides.reshuffleTitle}
                                aria-label={m.slides.reshuffleTitle}
                                className="h-[38px] px-3 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] inline-flex items-center justify-center shrink-0 cursor-pointer"
                            >
                                <ShuffleIcon size={16} weight="duotone" className="text-[#f97316]" />
                            </button>
                        ) : undefined
                    }
                />
            </section>
        </div>
    );
}
