import {
    DEFAULT_TITLE_STYLE_COLORS,
    MediaDesignPreset,
    MediaFrameStyle,
    PlayerSettings,
    TitleDesignPreset,
    TitleFontStyle,
    TitleStyle,
    TitleStyleColorsMap,
} from '../types/player';

export interface TitleFontOption {
    id: TitleFontStyle;
    label: string;
    family: string;
    letterSpacing?: string;
    fontWeight?: number;
}

export const TITLE_FONT_OPTIONS: TitleFontOption[] = [
    {
        id: 'modern',
        label: 'Modern',
        family: '"Outfit", "Plus Jakarta Sans", sans-serif',
        letterSpacing: '-0.02em',
        fontWeight: 700,
    },
    {
        id: 'serif',
        label: 'Editorial Serif',
        family: '"Playfair Display", Georgia, serif',
        letterSpacing: '-0.01em',
        fontWeight: 600,
    },
    {
        id: 'condensed',
        label: 'Schmal',
        family: '"Oswald", "Plus Jakarta Sans", sans-serif',
        letterSpacing: '0.02em',
        fontWeight: 600,
    },
    {
        id: 'mono',
        label: 'Schreibmaschine',
        family: '"IBM Plex Mono", ui-monospace, monospace',
        letterSpacing: '-0.02em',
        fontWeight: 500,
    },
];

const VALID_TITLE_FONTS: ReadonlySet<string> = new Set(['modern', 'serif', 'condensed', 'mono']);

export function sanitizeTitleFont(raw: unknown): TitleFontStyle {
    return typeof raw === 'string' && VALID_TITLE_FONTS.has(raw) ? (raw as TitleFontStyle) : 'modern';
}

export function getTitleFontConfig(font: TitleFontStyle | undefined): TitleFontOption {
    return TITLE_FONT_OPTIONS.find((opt) => opt.id === font) ?? TITLE_FONT_OPTIONS[0];
}

export interface TailwindColorOption {
    name: string;
    token: string;
    hex: string;
}

export const TAILWIND_ACCENT_COLORS: TailwindColorOption[] = [
    { name: 'Orange', token: 'orange-500', hex: '#f97316' },
    { name: 'Amber', token: 'amber-400', hex: '#fbbf24' },
    { name: 'Gelb', token: 'yellow-400', hex: '#facc15' },
    { name: 'Limette', token: 'lime-400', hex: '#a3e635' },
    { name: 'Smaragd', token: 'emerald-400', hex: '#34d399' },
    { name: 'Türkis', token: 'cyan-400', hex: '#22d3ee' },
    { name: 'Himmelblau', token: 'sky-400', hex: '#38bdf8' },
    { name: 'Indigo', token: 'indigo-400', hex: '#818cf8' },
    { name: 'Rose', token: 'rose-400', hex: '#fb7185' },
    { name: 'Zink', token: 'zinc-400', hex: '#a1a1aa' },
];

export const TAILWIND_TEXT_COLORS: TailwindColorOption[] = [
    { name: 'Weiß', token: 'white', hex: '#ffffff' },
    { name: 'Zink 50', token: 'zinc-50', hex: '#fafafa' },
    { name: 'Zink 100', token: 'zinc-100', hex: '#f4f4f5' },
    { name: 'Warmstein', token: 'stone-200', hex: '#e7e5e4' },
    { name: 'Amber 100', token: 'amber-100', hex: '#fef3c7' },
    { name: 'Himmel 100', token: 'sky-100', hex: '#e0f2fe' },
    { name: 'Rose 100', token: 'rose-100', hex: '#ffe4e6' },
    { name: 'Zink 300', token: 'zinc-300', hex: '#d4d4d8' },
];

export const BUILTIN_TITLE_PRESETS: TitleDesignPreset[] = [
    {
        id: 'title_kino_accent',
        name: 'Kino-Akzent',
        builtIn: true,
        titleStyle: 'accent',
        titleCount: true,
        titleDuration: 4,
        accentColor: DEFAULT_TITLE_STYLE_COLORS.accent.accentColor,
        textColor: DEFAULT_TITLE_STYLE_COLORS.accent.textColor,
    },
    {
        id: 'title_fotohintergrund',
        name: 'Fotohintergrund',
        builtIn: true,
        titleStyle: 'background',
        titleCount: true,
        titleDuration: 4.5,
        accentColor: DEFAULT_TITLE_STYLE_COLORS.background.accentColor,
        textColor: DEFAULT_TITLE_STYLE_COLORS.background.textColor,
    },
    {
        id: 'title_minimalistisch',
        name: 'Minimalistisch',
        builtIn: true,
        titleStyle: 'minimal',
        titleCount: false,
        titleDuration: 3.5,
        accentColor: DEFAULT_TITLE_STYLE_COLORS.minimal.accentColor,
        textColor: DEFAULT_TITLE_STYLE_COLORS.minimal.textColor,
    },
];

export const BUILTIN_MEDIA_PRESETS: MediaDesignPreset[] = [
    {
        id: 'media_kino_blur',
        name: 'Kino-Blur',
        builtIn: true,
        transStyle: 'zoom',
        transDuration: 0.7,
        slideDuration: 5,
        kenBurns: true,
        portraitMode: 'blur',
        mediaFrame: 'none',
    },
    {
        id: 'media_schwarz_pur',
        name: 'Schwarz pur',
        builtIn: true,
        transStyle: 'crossfade',
        transDuration: 1.2,
        slideDuration: 7,
        kenBurns: false,
        portraitMode: 'black',
        mediaFrame: 'none',
    },
    {
        id: 'media_galerie_rahmen',
        name: 'Galerie-Rahmen',
        builtIn: true,
        transStyle: 'crossfade',
        transDuration: 1.0,
        slideDuration: 7,
        kenBurns: false,
        portraitMode: 'black',
        mediaFrame: 'gallery',
    },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_MEDIA_FRAMES: ReadonlySet<string> = new Set(['none', 'gallery']);

export function isValidHexColor(value: unknown): value is string {
    return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHex(value: unknown, fallback: string): string {
    return isValidHexColor(value) ? value.trim().toLowerCase() : fallback;
}

export function sanitizeTitleStyleColors(raw: unknown): TitleStyleColorsMap {
    const base: TitleStyleColorsMap = {
        accent: { ...DEFAULT_TITLE_STYLE_COLORS.accent },
        background: { ...DEFAULT_TITLE_STYLE_COLORS.background },
        minimal: { ...DEFAULT_TITLE_STYLE_COLORS.minimal },
    };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return base;
    }
    const source = raw as Record<string, unknown>;
    (['accent', 'background', 'minimal'] as TitleStyle[]).forEach((style) => {
        const entry = source[style];
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            const obj = entry as Record<string, unknown>;
            base[style] = {
                accentColor: normalizeHex(obj.accentColor, DEFAULT_TITLE_STYLE_COLORS[style].accentColor),
                textColor: normalizeHex(obj.textColor, DEFAULT_TITLE_STYLE_COLORS[style].textColor),
            };
        }
    });
    return base;
}

export function sanitizeMediaFrame(raw: unknown): MediaFrameStyle {
    return typeof raw === 'string' && VALID_MEDIA_FRAMES.has(raw) ? (raw as MediaFrameStyle) : 'none';
}

export function getActiveTitleColors(settings: PlayerSettings) {
    const colorsMap = settings.titleStyleColors ?? DEFAULT_TITLE_STYLE_COLORS;
    const styleColors = colorsMap[settings.titleStyle] ?? DEFAULT_TITLE_STYLE_COLORS[settings.titleStyle];
    return {
        accentColor: normalizeHex(
            styleColors?.accentColor,
            DEFAULT_TITLE_STYLE_COLORS[settings.titleStyle].accentColor
        ),
        textColor: normalizeHex(
            styleColors?.textColor,
            DEFAULT_TITLE_STYLE_COLORS[settings.titleStyle].textColor
        ),
    };
}

export function findMatchingTitlePresetId(settings: PlayerSettings): string | null {
    const match = BUILTIN_TITLE_PRESETS.find((p) => p.titleStyle === settings.titleStyle);
    return match?.id ?? null;
}

export function findMatchingMediaPresetId(settings: PlayerSettings): string | null {
    const frame = settings.mediaFrame ?? 'none';
    const matches = (p: MediaDesignPreset) =>
        p.transStyle === settings.transStyle &&
        Math.abs(p.transDuration - settings.transDuration) < 0.05 &&
        Math.abs(p.slideDuration - settings.slideDuration) < 0.05 &&
        p.kenBurns === settings.kenBurns &&
        p.portraitMode === settings.portraitMode &&
        p.mediaFrame === frame;

    return BUILTIN_MEDIA_PRESETS.find(matches)?.id ?? null;
}

export function getTitleStyleLabel(style: TitleStyle): string {
    switch (style) {
        case 'accent':
            return 'Kino-Akzent';
        case 'background':
            return 'Fotohintergrund';
        case 'minimal':
            return 'Minimalistisch';
    }
}

export function hexToRgba(hex: string, alpha: number): string {
    const clean = normalizeHex(hex, '#ffffff').slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyTitlePresetToSettings(
    settings: PlayerSettings,
    preset: TitleDesignPreset
): PlayerSettings {
    const currentColors = sanitizeTitleStyleColors(settings.titleStyleColors);
    return {
        ...settings,
        titleStyle: preset.titleStyle,
        titleCount: preset.titleCount,
        titleDuration: preset.titleDuration,
        titlePresetId: preset.id,
        titleStyleColors: {
            ...currentColors,
            [preset.titleStyle]: currentColors[preset.titleStyle] ?? {
                accentColor: preset.accentColor,
                textColor: preset.textColor,
            },
        },
    };
}

export function applyMediaPresetToSettings(
    settings: PlayerSettings,
    preset: MediaDesignPreset
): PlayerSettings {
    return {
        ...settings,
        transStyle: preset.transStyle,
        transDuration: preset.transDuration,
        slideDuration: preset.slideDuration,
        kenBurns: preset.kenBurns,
        portraitMode: preset.portraitMode,
        mediaFrame: preset.mediaFrame,
        mediaPresetId: preset.id,
    };
}
