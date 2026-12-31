import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
    DEFAULT_INTRO_SUBTITLES,
    DEFAULT_INTRO_TITLES,
    DEFAULT_OUTRO_SUBTITLES,
    DEFAULT_OUTRO_TITLES,
    Lang,
    getDefaultIntroOutro,
    getMessages,
    translatePresetName,
} from '@/i18n';
import {
    DEFAULT_TITLE_STYLE_COLORS,
    MediaDesignPreset,
    PlayerSettings,
    TitleDesignPreset,
} from '@/types/player';
import {
    applyMediaPresetToSettings,
    applyTitlePresetToSettings,
    getActiveTitleColors,
} from '@/utils/designPresets';
import { loadSettings, saveSettings } from '@/utils/storage';

interface UsePlayerSettingsOptions {
    langRef: RefObject<Lang>;
    fmt: (template: string, params?: Record<string, string | number>) => string;
    showToast: (msg: string) => void;
}

export function usePlayerSettings({ langRef, fmt, showToast }: UsePlayerSettingsOptions) {
    const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
    const settingsRef = useRef<PlayerSettings>(settings);
    settingsRef.current = settings;

    const commitSettings = useCallback(
        (updater: Partial<PlayerSettings> | ((prev: PlayerSettings) => PlayerSettings)) => {
            setSettings((prev) => {
                const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
        },
        []
    );

    // Keep CSS timing variables synced
    useEffect(() => {
        document.documentElement.style.setProperty(
            '--transition-duration',
            `${settings.transDuration}s`
        );
        document.documentElement.style.setProperty(
            '--slide-duration',
            `${settings.slideDuration + 0.5}s`
        );
    }, [settings.transDuration, settings.slideDuration]);

    const syncDefaultTitlesForLanguage = useCallback(
        (lang: Lang) => {
            const defaults = getDefaultIntroOutro(lang);
            const prevSettings = settingsRef.current;
            const patch: Partial<PlayerSettings> = {};
            if (DEFAULT_INTRO_TITLES.has(prevSettings.introTitle)) {
                patch.introTitle = defaults.introTitle;
            }
            if (DEFAULT_INTRO_SUBTITLES.has(prevSettings.introSubtitle)) {
                patch.introSubtitle = defaults.introSubtitle;
            }
            if (DEFAULT_OUTRO_TITLES.has(prevSettings.outroTitle)) {
                patch.outroTitle = defaults.outroTitle;
            }
            if (DEFAULT_OUTRO_SUBTITLES.has(prevSettings.outroSubtitle)) {
                patch.outroSubtitle = defaults.outroSubtitle;
            }
            if (Object.keys(patch).length > 0) {
                commitSettings(patch);
            }
        },
        [commitSettings]
    );

    const handleSelectTitlePreset = useCallback(
        (preset: TitleDesignPreset) => {
            commitSettings((prev) => applyTitlePresetToSettings(prev, preset));
            showToast(
                fmt(getMessages(langRef.current).toasts.titleDesign, {
                    name: translatePresetName(preset.id, preset.name, langRef.current),
                })
            );
        },
        [commitSettings, fmt, langRef, showToast]
    );

    const handleUpdateActiveTitleColors = useCallback(
        (patch: { accentColor?: string; textColor?: string }) => {
            commitSettings((prev) => {
                const style = prev.titleStyle;
                const current = getActiveTitleColors(prev);
                return {
                    ...prev,
                    titleStyleColors: {
                        ...prev.titleStyleColors,
                        [style]: {
                            accentColor: patch.accentColor ?? current.accentColor,
                            textColor: patch.textColor ?? current.textColor,
                        },
                    },
                };
            });
        },
        [commitSettings]
    );

    const handleResetActiveTitleColors = useCallback(() => {
        commitSettings((prev) => {
            const style = prev.titleStyle;
            return {
                ...prev,
                titleStyleColors: {
                    ...prev.titleStyleColors,
                    [style]: { ...DEFAULT_TITLE_STYLE_COLORS[style] },
                },
            };
        });
        showToast(getMessages(langRef.current).toasts.colorsReset);
    }, [commitSettings, langRef, showToast]);

    const handleSelectMediaPreset = useCallback(
        (preset: MediaDesignPreset) => {
            commitSettings((prev) => applyMediaPresetToSettings(prev, preset));
            showToast(
                fmt(getMessages(langRef.current).toasts.mediaDesign, {
                    name: translatePresetName(preset.id, preset.name, langRef.current),
                })
            );
        },
        [commitSettings, fmt, langRef, showToast]
    );

    return {
        settings,
        settingsRef,
        commitSettings,
        updateSettings: commitSettings,
        syncDefaultTitlesForLanguage,
        handleSelectTitlePreset,
        handleUpdateActiveTitleColors,
        handleResetActiveTitleColors,
        handleSelectMediaPreset,
    };
}
