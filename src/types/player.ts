export type TitleStyle = 'accent' | 'background' | 'minimal';
export type TransitionStyle = 'crossfade' | 'zoom' | 'slide' | 'cut';
export type PortraitMode = 'blur' | 'black';
export type VideoAudioMode = 'duck' | 'pause' | 'mute';
export type CaptionMode = 'off' | 'filename' | 'chapter_filename';
export type PresenterKeyMode = 'slide' | 'theme';
export type SlideShuffleMode = 'off' | 'theme' | 'all';
export type MediaRotation = 0 | 90 | 180 | 270;
export type MediaFrameStyle = 'none' | 'gallery';
export type TitleFontStyle = 'modern' | 'serif' | 'condensed' | 'mono';
export type MediaSortMode = 'name' | 'date';

export interface GeoCoords {
    lat: number;
    lon: number;
}

export interface TitleStyleColorConfig {
    accentColor: string;
    textColor: string;
}

export type TitleStyleColorsMap = Record<TitleStyle, TitleStyleColorConfig>;

export interface TitleDesignPreset {
    id: string;
    name: string;
    builtIn?: boolean;
    titleStyle: TitleStyle;
    titleCount: boolean;
    titleDuration: number;
    accentColor: string;
    textColor: string;
}

export interface MediaDesignPreset {
    id: string;
    name: string;
    builtIn?: boolean;
    transStyle: TransitionStyle;
    transDuration: number;
    slideDuration: number;
    kenBurns: boolean;
    portraitMode: PortraitMode;
    mediaFrame: MediaFrameStyle;
}

export interface PlayerSettings {
    stripPrefix: boolean;
    introEnabled: boolean;
    introTitle: string;
    introSubtitle: string;
    introDuration: number;
    outroEnabled: boolean;
    outroTitle: string;
    outroSubtitle: string;
    outroDuration: number;
    showLoop: boolean;
    fadeOutOnEnd: boolean;
    titleEnabled: boolean;
    titleStyle: TitleStyle;
    titleFont: TitleFontStyle;
    titleStyleColors: TitleStyleColorsMap;
    titleDuration: number;
    titleCount: boolean;
    showSlideCategory: boolean;
    slideDuration: number;
    transDuration: number;
    transStyle: TransitionStyle;
    portraitMode: PortraitMode;
    mediaFrame: MediaFrameStyle;
    kenBurns: boolean;
    captionMode: CaptionMode;
    captionStripPrefix: boolean;
    presenterKeyMode: PresenterKeyMode;
    stageClickNav: boolean;
    wakeLockEnabled: boolean;
    volume: number;
    audioShuffle: boolean;
    audioLoop: boolean;
    audioFade: boolean;
    videoAudioMode: VideoAudioMode;
    videoMaxDuration: number;
    duckLevel: number;
    slideShuffle: SlideShuffleMode;
    mediaSort: MediaSortMode;
    standbyMode: boolean;
    showExifDate: boolean;
    safeAreaPct: number;
    brightnessPct: number;
    contrastPct: number;
    autoSaveFolderConfig: boolean;
    autoOpenPresenterOnExtended: boolean;
    beatSyncEnabled: boolean;
    routeMapsEnabled: boolean;
    routeMapDuration: number;
    routeMapShowDistance: boolean;
    titlePresetId?: string;
    mediaPresetId?: string;
}

export interface MediaItem {
    key: string;
    type: 'image' | 'video';
    name: string;
    url: string;
    file?: File;
    relativePath?: string;
    exifDate?: string;
    durationSec?: number;
}

export interface ThemeGroup {
    id: string;
    rawName: string;
    customTitle: string;
    enabled: boolean;
    items: MediaItem[];
}

export interface AudioTrack {
    name: string;
    url: string;
    file?: File;
    relativePath?: string;
    themeId?: string;
}

export interface ZipProgress {
    mode: 'import' | 'export';
    done: number;
    total: number;
}

export interface SequenceSlide {
    slideKey: string;
    type: 'intro' | 'title' | 'image' | 'video' | 'map' | 'outro';
    title?: string;
    subtitle?: string;
    url?: string;
    name?: string;
    bgUrl?: string;
    photoCount?: number;
    videoCount?: number;
    durationSec?: number;
    themeId: string;
    themeRawName?: string;
    themeIndex: number;
    themeTitle: string;
    mediaNumber?: number;
    mediaTotal?: number;
    exifDate?: string;
    fromCoords?: GeoCoords;
    toCoords?: GeoCoords;
    fromLabel?: string;
    toLabel?: string;
    distanceKm?: number;
    visitedCoords?: GeoCoords[];
    durationMs: number;
}

export interface ThemePresetOverride {
    rawName: string;
    customTitle: string;
    enabled: boolean;
    order: number;
}

export const STORAGE_KEY = 'beamer_foto_player_settings_v3';

export const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif']);
export const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov']);
export const AUDIO_EXTS = new Set(['mp3', 'm4a', 'wav', 'ogg', 'flac']);
export const AUDIO_FOLDER_NAMES = new Set(['musik', 'music', 'audio']);
export const FOLDER_CONFIG_FILENAME = 'snapshow.json';
export const NOTES_FILENAME = 'notes.md';
export const ALT_NOTES_FILENAMES = new Set(['notes.md', 'moderation.md']);

export const DEFAULT_TITLE_STYLE_COLORS: TitleStyleColorsMap = {
    accent: { accentColor: '#f97316', textColor: '#ffffff' },
    background: { accentColor: '#fbbf24', textColor: '#fafafa' },
    minimal: { accentColor: '#a1a1aa', textColor: '#f4f4f5' },
};

export const DEFAULT_SETTINGS: PlayerSettings = {
    stripPrefix: true,
    introEnabled: true,
    introTitle: 'Our Presentation',
    introSubtitle: 'Our finest moments',
    introDuration: 5,
    outroEnabled: false,
    outroTitle: 'Thank you!',
    outroSubtitle: 'Thanks for watching',
    outroDuration: 6,
    showLoop: true,
    fadeOutOnEnd: true,
    titleEnabled: true,
    titleStyle: 'accent',
    titleFont: 'modern',
    titleStyleColors: {
        accent: { ...DEFAULT_TITLE_STYLE_COLORS.accent },
        background: { ...DEFAULT_TITLE_STYLE_COLORS.background },
        minimal: { ...DEFAULT_TITLE_STYLE_COLORS.minimal },
    },
    titleDuration: 4,
    titleCount: true,
    showSlideCategory: false,
    slideDuration: 6,
    transDuration: 0.9,
    transStyle: 'crossfade',
    portraitMode: 'blur',
    mediaFrame: 'none',
    kenBurns: true,
    captionMode: 'off',
    captionStripPrefix: true,
    presenterKeyMode: 'slide',
    stageClickNav: true,
    wakeLockEnabled: true,
    volume: 75,
    audioShuffle: false,
    audioLoop: true,
    audioFade: true,
    videoAudioMode: 'duck',
    videoMaxDuration: 0,
    duckLevel: 15,
    slideShuffle: 'off',
    mediaSort: 'name',
    standbyMode: false,
    showExifDate: false,
    safeAreaPct: 0,
    brightnessPct: 100,
    contrastPct: 100,
    autoSaveFolderConfig: true,
    autoOpenPresenterOnExtended: false,
    beatSyncEnabled: false,
    routeMapsEnabled: false,
    routeMapDuration: 5,
    routeMapShowDistance: true,
    titlePresetId: 'title_kino_accent',
    mediaPresetId: undefined,
};
