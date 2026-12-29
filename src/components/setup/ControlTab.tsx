import { useEffect, useState } from 'react';
import { FrameCornersIcon, PresentationIcon } from '@phosphor-icons/react';
import { formatPercentForLang, useI18n } from '@/i18n';
import { PlayerSettings, PresenterKeyMode } from '@/types/player';
import {
    getPresenterHref,
    getScreenExtendedState,
    isPresenterChannelSupported,
    subscribeScreenExtendedChange,
} from '@/utils/presenterChannel';
import { RangeField, SelectField, ToggleRow } from '@/components/ui/FormControls';

interface ControlTabProps {
    settings: PlayerSettings;
    onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
    onOpenTestPattern: () => void;
}

export function ControlTab({
    settings,
    onUpdateSettings,
    onOpenTestPattern,
}: ControlTabProps) {
    const { lang, m } = useI18n();
    const hasBeamerTuningChanged =
        settings.safeAreaPct !== 0 ||
        settings.brightnessPct !== 100 ||
        settings.contrastPct !== 100;
    const presenterSupported = isPresenterChannelSupported();
    const presenterHref = presenterSupported ? getPresenterHref() : '';
    const [extendedScreen, setExtendedScreen] = useState<boolean | null>(() =>
        getScreenExtendedState()
    );

    useEffect(() => {
        if (!presenterSupported) return;
        return subscribeScreenExtendedChange(setExtendedScreen);
    }, [presenterSupported]);

    const screenStatusText =
        extendedScreen === true
            ? m.control.screenExtendedDetected
            : extendedScreen === false
              ? m.control.screenExtendedNone
              : m.control.screenExtendedUnsupported;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                    {m.control.sectionTitle}
                </h3>
                <div className="flex flex-col gap-3.5">
                    <ToggleRow
                        label={m.control.wakeLock}
                        checked={settings.wakeLockEnabled}
                        onChange={(wakeLockEnabled) => onUpdateSettings({ wakeLockEnabled })}
                    />
                    <ToggleRow
                        label={m.control.stageClickNav}
                        checked={settings.stageClickNav}
                        onChange={(stageClickNav) => onUpdateSettings({ stageClickNav })}
                    />
                    <ToggleRow
                        label={
                            <>
                                {m.control.autoSave}
                                <span className="font-mono text-xs text-[#c4c4cc]">
                                    snapshow.json
                                </span>{' '}
                                <span className="text-xs text-[#8e8e98]">
                                    {m.control.autoSaveHint}
                                </span>
                            </>
                        }
                        checked={settings.autoSaveFolderConfig}
                        onChange={(autoSaveFolderConfig) =>
                            onUpdateSettings({ autoSaveFolderConfig })
                        }
                    />
                </div>
                <SelectField<PresenterKeyMode>
                    id="opt-presenter-mode"
                    label={m.control.presenterMode}
                    value={settings.presenterKeyMode}
                    onChange={(presenterKeyMode) => onUpdateSettings({ presenterKeyMode })}
                    options={[
                        { value: 'slide', label: m.control.presenterSlide },
                        { value: 'theme', label: m.control.presenterTheme },
                    ]}
                    className="pt-2 border-t border-[#2a2a30]"
                />
            </section>

            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.control.tuningTitle}
                    </h3>
                    {hasBeamerTuningChanged && (
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings({
                                    safeAreaPct: 0,
                                    brightnessPct: 100,
                                    contrastPct: 100,
                                })
                            }
                            className="text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer"
                        >
                            {m.common.reset}
                        </button>
                    )}
                </div>
                <RangeField
                    id="opt-safe-area"
                    label={m.control.safeArea}
                    valueLabel={formatPercentForLang(settings.safeAreaPct, lang)}
                    min={0}
                    max={8}
                    step={0.5}
                    value={settings.safeAreaPct}
                    onChange={(safeAreaPct) => onUpdateSettings({ safeAreaPct })}
                />
                <RangeField
                    id="opt-brightness"
                    label={m.control.brightness}
                    valueLabel={formatPercentForLang(settings.brightnessPct, lang)}
                    min={70}
                    max={140}
                    step={1}
                    value={settings.brightnessPct}
                    onChange={(val) => onUpdateSettings({ brightnessPct: Math.round(val) })}
                />
                <RangeField
                    id="opt-contrast"
                    label={m.control.contrast}
                    valueLabel={formatPercentForLang(settings.contrastPct, lang)}
                    min={70}
                    max={140}
                    step={1}
                    value={settings.contrastPct}
                    onChange={(val) => onUpdateSettings({ contrastPct: Math.round(val) })}
                />
                <button
                    type="button"
                    onClick={onOpenTestPattern}
                    className="mt-1 h-9 px-3 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-xs font-medium text-[#e4e4e7] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                    <FrameCornersIcon size={16} weight="duotone" className="text-[#f97316]" />
                    <span>{m.control.testPatternButton}</span>
                </button>
            </section>

            <section className="md:col-span-2 bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                            {m.control.presenterSectionTitle}
                        </h3>
                        <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                            {presenterSupported
                                ? m.control.presenterDesc
                                : m.control.presenterUnsupported}
                        </p>
                    </div>
                    {presenterSupported && (
                        <a
                            href={presenterHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-[#f4f4f5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <PresentationIcon size={17} weight="duotone" className="text-[#f97316]" />
                            <span>{m.control.presenterOpenButton}</span>
                        </a>
                    )}
                </div>
                {presenterSupported && (
                    <div className="pt-3.5 border-t border-[#2a2a30] flex flex-col gap-2">
                        <ToggleRow
                            label={m.control.autoOpenPresenter}
                            checked={settings.autoOpenPresenterOnExtended}
                            onChange={(autoOpenPresenterOnExtended) =>
                                onUpdateSettings({ autoOpenPresenterOnExtended })
                            }
                        />
                        <p
                            className={`text-xs leading-relaxed ${
                                extendedScreen === true ? 'text-emerald-400' : 'text-[#8e8e98]'
                            }`}
                        >
                            {screenStatusText}
                        </p>
                    </div>
                )}
            </section>
        </div>
    );
}
