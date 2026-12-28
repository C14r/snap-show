import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import de from '@/i18n/de.json';
import en from '@/i18n/en.json';

export type Lang = 'en' | 'de';
export type Messages = typeof en;

// Type-level verification ensuring de.json matches en.json keys exactly
const MESSAGES: Record<Lang, Messages> = { en, de };

export const LANG_STORAGE_KEY = 'snapshow_lang_v1';

export const DEFAULT_INTRO_TITLES: ReadonlySet<string> = new Set([
    en.defaults.introTitle,
    de.defaults.introTitle,
]);
export const DEFAULT_INTRO_SUBTITLES: ReadonlySet<string> = new Set([
    en.defaults.introSubtitle,
    de.defaults.introSubtitle,
]);
export const DEFAULT_OUTRO_TITLES: ReadonlySet<string> = new Set([
    en.defaults.outroTitle,
    de.defaults.outroTitle,
]);
export const DEFAULT_OUTRO_SUBTITLES: ReadonlySet<string> = new Set([
    en.defaults.outroSubtitle,
    de.defaults.outroSubtitle,
]);
export const DEFAULT_GENERAL_TITLES: ReadonlySet<string> = new Set([
    en.defaults.generalChapter,
    de.defaults.generalChapter,
]);
export const DEFAULT_SELECTED_FILES_LABELS: ReadonlySet<string> = new Set([
    en.defaults.selectedFiles,
    de.defaults.selectedFiles,
]);

export function detectInitialLang(): Lang {
    try {
        const stored = localStorage.getItem(LANG_STORAGE_KEY);
        if (stored === 'de' || stored === 'en') {
            return stored;
        }
    } catch {
        // Ignore unavailable localStorage
    }
    if (typeof navigator !== 'undefined') {
        const candidates =
            Array.isArray(navigator.languages) && navigator.languages.length > 0
                ? navigator.languages
                : [navigator.language];
        for (const candidate of candidates) {
            if (typeof candidate === 'string' && candidate.toLowerCase().startsWith('de')) {
                return 'de';
            }
            if (typeof candidate === 'string' && candidate.toLowerCase().startsWith('en')) {
                return 'en';
            }
        }
    }
    return 'en';
}

export function getMessages(lang: Lang): Messages {
    return MESSAGES[lang] ?? MESSAGES.en;
}

export function getDefaultIntroOutro(lang: Lang) {
    const m = getMessages(lang);
    return {
        introTitle: m.defaults.introTitle,
        introSubtitle: m.defaults.introSubtitle,
        outroTitle: m.defaults.outroTitle,
        outroSubtitle: m.defaults.outroSubtitle,
    };
}

export function isSelectedFilesLabel(name: string): boolean {
    return DEFAULT_SELECTED_FILES_LABELS.has(name);
}

export function formatTemplate(
    template: string,
    params?: Record<string, string | number>
): string {
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, key: string) =>
        Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : `{${key}}`
    );
}

export function formatSecondsForLang(val: number, lang: Lang): string {
    const num = Number(val).toFixed(1);
    const formatted = lang === 'de' ? num.replace('.', ',') : num;
    return formatTemplate(MESSAGES[lang].formats.seconds, { value: formatted });
}

export function formatPercentForLang(val: number, lang: Lang): string {
    return formatTemplate(MESSAGES[lang].formats.percent, { value: val });
}

export function formatMediaCountForLang(
    photoCount: number,
    videoCount: number,
    lang: Lang
): string {
    const f = MESSAGES[lang].formats;
    const parts: string[] = [];
    if (photoCount > 0) {
        parts.push(
            formatTemplate(photoCount === 1 ? f.photoOne : f.photoMany, { count: photoCount })
        );
    }
    if (videoCount > 0) {
        parts.push(
            formatTemplate(videoCount === 1 ? f.videoOne : f.videoMany, { count: videoCount })
        );
    }
    return parts.length > 0 ? parts.join(' · ') : f.zeroFiles;
}

export function formatTopicCountForLang(count: number, lang: Lang): string {
    const f = MESSAGES[lang].formats;
    return formatTemplate(count === 1 ? f.topicOne : f.topicMany, { count });
}

export function formatTrackCountForLang(count: number, lang: Lang): string {
    const f = MESSAGES[lang].formats;
    return formatTemplate(count === 1 ? f.trackOne : f.trackMany, { count });
}

export function formatRemainingTimeForLang(totalSeconds: number, lang: Lang): string {
    const f = MESSAGES[lang].formats;
    const secs = Math.max(0, Math.round(totalSeconds));
    if (secs < 60) return formatTemplate(f.remSec, { sec: secs });
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0
            ? formatTemplate(f.remHrsMin, { hrs, min: remMins })
            : formatTemplate(f.remHrs, { hrs });
    }
    return formatTemplate(f.remMinSec, { min: mins, sec: String(remSecs).padStart(2, '0') });
}

export function formatDurationEstimateForLang(totalSeconds: number, lang: Lang): string {
    const f = MESSAGES[lang].formats;
    const secs = Math.max(0, Math.round(totalSeconds));
    if (secs < 60) return formatTemplate(f.estSec, { sec: secs });
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0
            ? formatTemplate(f.estHrsMin, { hrs, min: remMins })
            : formatTemplate(f.estHrs, { hrs });
    }
    return remSecs >= 15
        ? formatTemplate(f.estMinSec, { min: mins, sec: String(remSecs).padStart(2, '0') })
        : formatTemplate(f.estMin, { min: mins });
}

export function formatExifTimestampForLang(timestampMs: number, lang: Lang): string {
    try {
        return new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-US', {
            year: 'numeric',
            month: lang === 'de' ? '2-digit' : 'short',
            day: lang === 'de' ? '2-digit' : 'numeric',
        }).format(new Date(timestampMs));
    } catch {
        const d = new Date(timestampMs);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return lang === 'de' ? `${day}.${m}.${y}` : `${y}-${m}-${day}`;
    }
}

export function getCollatorForLang(lang: Lang): Intl.Collator {
    return new Intl.Collator(lang === 'de' ? 'de' : 'en', { numeric: true, sensitivity: 'base' });
}

export function translatePresetName(id: string | undefined, fallback: string, lang: Lang): string {
    const p = MESSAGES[lang].presets;
    switch (id) {
        case 'title_kino_accent':
            return p.titleAccent;
        case 'title_fotohintergrund':
            return p.titleBackground;
        case 'title_minimalistisch':
            return p.titleMinimal;
        case 'media_kino_blur':
            return p.mediaCinemaBlur;
        case 'media_schwarz_pur':
            return p.mediaPureBlack;
        case 'media_galerie_rahmen':
            return p.mediaGalleryFrame;
        default:
            return fallback;
    }
}

export function translateTitleStyleLabel(style: 'accent' | 'background' | 'minimal', lang: Lang): string {
    const p = MESSAGES[lang].presets;
    switch (style) {
        case 'accent':
            return p.titleAccent;
        case 'background':
            return p.titleBackground;
        case 'minimal':
            return p.titleMinimal;
    }
}

export function translateFontLabel(fontId: 'modern' | 'serif' | 'condensed' | 'mono', lang: Lang): string {
    return MESSAGES[lang].fonts[fontId];
}

export function translateColorName(token: string, fallback: string, lang: Lang): string {
    const c = MESSAGES[lang].colors;
    const map: Record<string, string> = {
        'orange-500': c.orange,
        'amber-400': c.amber,
        'yellow-400': c.yellow,
        'lime-400': c.lime,
        'emerald-400': c.emerald,
        'cyan-400': c.cyan,
        'sky-400': c.sky,
        'indigo-400': c.indigo,
        'rose-400': c.rose,
        'zinc-400': c.zinc,
        white: c.white,
        'zinc-50': c.zinc50,
        'zinc-100': c.zinc100,
        'stone-200': c.stone200,
        'amber-100': c.amber100,
        'sky-100': c.sky100,
        'rose-100': c.rose100,
        'zinc-300': c.zinc300,
    };
    return map[token] ?? fallback;
}

interface I18nContextValue {
    lang: Lang;
    setLang: (lang: Lang) => void;
    m: Messages;
    fmt: (template: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>(() => detectInitialLang());

    const setLang = useCallback((next: Lang) => {
        setLangState(next);
        try {
            localStorage.setItem(LANG_STORAGE_KEY, next);
        } catch {
            // Ignore unavailable localStorage
        }
    }, []);

    useEffect(() => {
        document.documentElement.lang = lang;
        const desc = MESSAGES[lang].meta.description;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', desc);
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', desc);
    }, [lang]);

    const value = useMemo<I18nContextValue>(
        () => ({
            lang,
            setLang,
            m: MESSAGES[lang],
            fmt: formatTemplate,
        }),
        [lang, setLang]
    );

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
    const ctx = useContext(I18nContext);
    if (!ctx) {
        throw new Error('useI18n must be used within an I18nProvider');
    }
    return ctx;
}
