import {
    DEFAULT_SETTINGS,
    FOLDER_CONFIG_FILENAME,
    MediaRotation,
    PlayerSettings,
    STORAGE_KEY,
    ThemePresetOverride,
} from '@/types/player';
import { sanitizeMediaFrame, sanitizeTitleFont, sanitizeTitleStyleColors } from '@/utils/designPresets';
import { triggerBlobDownload } from '@/utils/fileUtils';
import { detectInitialLang, getDefaultIntroOutro } from '@/i18n';

const AUTOSAVE_DEFAULT_MIGRATION_KEY = 'beamer_foto_player_autosave_default_v1';

function mergeSettingsWithDefaults(parsed: Record<string, unknown>): PlayerSettings {
    return {
        ...DEFAULT_SETTINGS,
        ...(parsed as Partial<PlayerSettings>),
        titleFont: sanitizeTitleFont(parsed.titleFont),
        titleStyleColors: sanitizeTitleStyleColors(parsed.titleStyleColors),
        mediaFrame: sanitizeMediaFrame(parsed.mediaFrame),
        mediaSort: parsed.mediaSort === 'date' ? 'date' : 'name',
        fadeOutOnEnd:
            typeof parsed.fadeOutOnEnd === 'boolean'
                ? parsed.fadeOutOnEnd
                : DEFAULT_SETTINGS.fadeOutOnEnd,
        showSlideCategory:
            typeof parsed.showSlideCategory === 'boolean'
                ? parsed.showSlideCategory
                : DEFAULT_SETTINGS.showSlideCategory,
    };
}

export function loadSettings(): PlayerSettings {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(AUTOSAVE_DEFAULT_MIGRATION_KEY, '1');
            const initialDefaults = getDefaultIntroOutro(detectInitialLang());
            return {
                ...DEFAULT_SETTINGS,
                ...initialDefaults,
                titleStyleColors: sanitizeTitleStyleColors(DEFAULT_SETTINGS.titleStyleColors),
            };
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
            return {
                ...DEFAULT_SETTINGS,
                titleStyleColors: sanitizeTitleStyleColors(DEFAULT_SETTINGS.titleStyleColors),
            };
        }
        const merged = mergeSettingsWithDefaults(parsed as Record<string, unknown>);
        if (!localStorage.getItem(AUTOSAVE_DEFAULT_MIGRATION_KEY)) {
            merged.autoSaveFolderConfig = true;
            localStorage.setItem(AUTOSAVE_DEFAULT_MIGRATION_KEY, '1');
            saveSettings(merged);
        }
        return merged;
    } catch {
        return {
            ...DEFAULT_SETTINGS,
            titleStyleColors: sanitizeTitleStyleColors(DEFAULT_SETTINGS.titleStyleColors),
        };
    }
}

export function saveSettings(settings: PlayerSettings): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
        // localStorage may be unavailable in restricted contexts
    }
}

export interface ParsedFolderConfig {
    name?: string;
    settings: Partial<PlayerSettings>;
    themeOverrides?: ThemePresetOverride[];
    hiddenMediaKeys?: string[];
    favoriteMediaKeys?: string[];
    mediaRotations?: Record<string, MediaRotation>;
    chapterMediaOrders?: Record<string, string[]>;
    presenterNotes?: Record<string, string>;
    mediaCaptions?: Record<string, string>;
}

function sanitizeMediaKeyList(raw: unknown): string[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const valid = raw.filter((item): item is string => typeof item === 'string' && item.length > 0);
    return valid.length > 0 ? Array.from(new Set(valid)) : undefined;
}

function sanitizeChapterMediaOrders(raw: unknown): Record<string, string[]> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, string[]> = {};
    let count = 0;
    for (const [chapterKey, val] of Object.entries(raw as Record<string, unknown>)) {
        if (!chapterKey || !Array.isArray(val)) continue;
        const clean = val.filter((item): item is string => typeof item === 'string' && item.length > 0);
        if (clean.length > 0) {
            out[chapterKey] = Array.from(new Set(clean));
            count += 1;
        }
    }
    return count > 0 ? out : undefined;
}

function sanitizeMediaRotations(raw: unknown): Record<string, MediaRotation> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, MediaRotation> = {};
    let count = 0;
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (val === 90 || val === 180 || val === 270) {
            out[key] = val;
            count += 1;
        }
    }
    return count > 0 ? out : undefined;
}

function sanitizePresenterNotes(raw: unknown): Record<string, string> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, string> = {};
    let count = 0;
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (key && typeof val === 'string' && val.trim().length > 0) {
            out[key] = val;
            count += 1;
        }
    }
    return count > 0 ? out : undefined;
}

function sanitizeMediaCaptions(raw: unknown): Record<string, string> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, string> = {};
    let count = 0;
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (key && typeof val === 'string') {
            const trimmed = val.trim();
            if (trimmed.length > 0) {
                out[key] = trimmed;
                count += 1;
            }
        }
    }
    return count > 0 ? out : undefined;
}

function sanitizeSettingsPatch(raw: unknown): Partial<PlayerSettings> {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return {};
    }
    const source = raw as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof PlayerSettings)[]) {
        if (key === 'titleFont') {
            if (typeof source.titleFont === 'string') {
                patch.titleFont = sanitizeTitleFont(source.titleFont);
            }
            continue;
        }
        if (key === 'titleStyleColors') {
            if (source.titleStyleColors && typeof source.titleStyleColors === 'object') {
                patch.titleStyleColors = sanitizeTitleStyleColors(source.titleStyleColors);
            }
            continue;
        }
        if (key === 'mediaSort') {
            if (source.mediaSort === 'name' || source.mediaSort === 'date') {
                patch.mediaSort = source.mediaSort;
            }
            continue;
        }
        if (key === 'mediaFrame') {
            if (typeof source.mediaFrame === 'string') {
                patch.mediaFrame = sanitizeMediaFrame(source.mediaFrame);
            }
            continue;
        }
        if (key === 'titlePresetId' || key === 'mediaPresetId') {
            if (typeof source[key] === 'string') {
                patch[key] = source[key];
            }
            continue;
        }
        if (key in source && source[key] !== undefined && typeof source[key] === typeof DEFAULT_SETTINGS[key]) {
            patch[key] = source[key];
        }
    }
    return patch as Partial<PlayerSettings>;
}

function sanitizeThemeOverrides(raw: unknown): ThemePresetOverride[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const valid = raw
        .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
        .filter(
            (item) =>
                typeof item.rawName === 'string' &&
                typeof item.customTitle === 'string' &&
                typeof item.enabled === 'boolean' &&
                typeof item.order === 'number' &&
                Number.isFinite(item.order)
        )
        .map((item) => ({
            rawName: item.rawName as string,
            customTitle: item.customTitle as string,
            enabled: item.enabled as boolean,
            order: item.order as number,
        }));
    return valid.length > 0 ? valid : undefined;
}

export function buildFolderConfigJson(
    settings: PlayerSettings,
    themeOverrides?: ThemePresetOverride[],
    name = 'Folder Configuration',
    hiddenMediaKeys?: string[],
    mediaRotations?: Record<string, MediaRotation>,
    favoriteMediaKeys?: string[],
    chapterMediaOrders?: Record<string, string[]>,
    presenterNotes?: Record<string, string>,
    mediaCaptions?: Record<string, string>
): string {
    const cleanRotations = sanitizeMediaRotations(mediaRotations);
    const cleanFavorites = sanitizeMediaKeyList(favoriteMediaKeys);
    const cleanOrders = sanitizeChapterMediaOrders(chapterMediaOrders);
    const cleanNotes = sanitizePresenterNotes(presenterNotes);
    const cleanCaptions = sanitizeMediaCaptions(mediaCaptions);
    const payload = {
        app: 'SnapShow',
        version: 1,
        preset: {
            id: `folder_cfg_${Date.now()}`,
            name,
            savedAt: new Date().toISOString(),
            settings,
            ...(themeOverrides && themeOverrides.length > 0 ? { themeOverrides } : {}),
            ...(hiddenMediaKeys && hiddenMediaKeys.length > 0 ? { hiddenMediaKeys } : {}),
            ...(cleanFavorites ? { favoriteMediaKeys: cleanFavorites } : {}),
            ...(cleanRotations ? { mediaRotations: cleanRotations } : {}),
            ...(cleanOrders ? { chapterMediaOrders: cleanOrders } : {}),
            ...(cleanNotes ? { presenterNotes: cleanNotes } : {}),
            ...(cleanCaptions ? { mediaCaptions: cleanCaptions } : {}),
        },
    };

    return JSON.stringify(payload, null, 4);
}

export function exportFolderConfigToJson(
    settings: PlayerSettings,
    themeOverrides?: ThemePresetOverride[],
    name = 'Folder Configuration',
    hiddenMediaKeys?: string[],
    mediaRotations?: Record<string, MediaRotation>,
    favoriteMediaKeys?: string[],
    chapterMediaOrders?: Record<string, string[]>,
    presenterNotes?: Record<string, string>,
    mediaCaptions?: Record<string, string>
): void {
    const json = buildFolderConfigJson(
        settings,
        themeOverrides,
        name,
        hiddenMediaKeys,
        mediaRotations,
        favoriteMediaKeys,
        chapterMediaOrders,
        presenterNotes,
        mediaCaptions
    );
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), FOLDER_CONFIG_FILENAME, 1000);
}

export async function parseFolderConfigFile(file: File): Promise<ParsedFolderConfig> {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid snapshow.json');
    }

    const root = parsed as Record<string, unknown>;
    const candidate =
        'preset' in root && root.preset && typeof root.preset === 'object' && !Array.isArray(root.preset)
            ? (root.preset as Record<string, unknown>)
            : root;

    const rawSettings =
        'settings' in candidate && candidate.settings && typeof candidate.settings === 'object'
            ? candidate.settings
            : candidate;

    const settings = sanitizeSettingsPatch(rawSettings);
    const themeOverrides = sanitizeThemeOverrides(candidate.themeOverrides);
    const hiddenMediaKeys = sanitizeMediaKeyList(candidate.hiddenMediaKeys);
    const favoriteMediaKeys = sanitizeMediaKeyList(candidate.favoriteMediaKeys);
    const mediaRotations = sanitizeMediaRotations(candidate.mediaRotations);
    const chapterMediaOrders = sanitizeChapterMediaOrders(candidate.chapterMediaOrders);
    const presenterNotes = sanitizePresenterNotes(candidate.presenterNotes);
    const mediaCaptions = sanitizeMediaCaptions(candidate.mediaCaptions);
    const name = typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name.trim() : undefined;

    if (
        Object.keys(settings).length === 0 &&
        !themeOverrides &&
        !hiddenMediaKeys &&
        !favoriteMediaKeys &&
        !mediaRotations &&
        !chapterMediaOrders &&
        !presenterNotes &&
        !mediaCaptions
    ) {
        throw new Error('No valid settings found in snapshow.json');
    }

    return {
        name,
        settings,
        themeOverrides,
        hiddenMediaKeys,
        favoriteMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        presenterNotes,
        mediaCaptions,
    };
}
