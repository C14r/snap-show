import { Lang } from '@/i18n';
import {
    GeoCoords,
    MediaRotation,
    SequenceSlide,
    TitleFontStyle,
    TitleStyle,
    TitleStyleColorConfig,
} from '@/types/player';

export const PRESENTER_CHANNEL_NAME = 'snapshow_presenter_v1';

export type PresenterCommand =
    | { type: 'togglePlay' }
    | { type: 'prev' }
    | { type: 'next' }
    | { type: 'prevTheme' }
    | { type: 'nextTheme' }
    | { type: 'goToSlide'; index: number }
    | { type: 'toggleBlackout' }
    | { type: 'restart' }
    | { type: 'toggleFavoriteCurrent' }
    | { type: 'rotateCurrentSlide'; delta?: 90 | -90 }
    | { type: 'hideCurrentSlide' }
    | { type: 'prevTrack' }
    | { type: 'nextTrack' }
    | { type: 'toggleMute' }
    | { type: 'setVolume'; volume: number }
    | { type: 'toggleOverview' }
    | { type: 'toggleTestPattern' }
    | { type: 'toggleFullscreen' }
    | { type: 'setPresenterNote'; slideKey: string; text: string }
    | { type: 'setMediaCaption'; slideKey: string; text: string }
    | { type: 'importNotesMarkdown'; markdown: string; mode: 'merge' | 'replace' }
    | { type: 'exportNotes' };

export interface PresenterSlidePreview {
    slideKey: string;
    type: SequenceSlide['type'];
    title?: string;
    subtitle?: string;
    url?: string;
    bgUrl?: string;
    name?: string;
    caption?: string;
    themeId: string;
    themeTitle: string;
    exifDate?: string;
    photoCount?: number;
    videoCount?: number;
    rotation: MediaRotation;
    mediaNumber?: number;
    mediaTotal?: number;
    durationSec?: number;
    fromCoords?: GeoCoords;
    toCoords?: GeoCoords;
    fromLabel?: string;
    toLabel?: string;
    distanceKm?: number;
    visitedCoords?: GeoCoords[];
}

export interface PresenterOutlineSlide {
    index: number;
    slideKey: string;
    type: SequenceSlide['type'];
    title?: string;
    name?: string;
    themeId: string;
    themeIndex: number;
    themeTitle: string;
    url?: string;
    bgUrl?: string;
    rotation: MediaRotation;
    mediaNumber?: number;
    mediaTotal?: number;
    isFavorite: boolean;
    hasNote: boolean;
    durationSec?: number;
}

export interface PresenterChapterItem {
    themeId: string;
    themeIndex: number;
    themeTitle: string;
    startIndex: number;
    count: number;
}

export interface PresenterNotice {
    id: number;
    kind: 'info' | 'warning';
    message: string;
}

export interface PresenterSnapshot {
    lang: Lang;
    isStarted: boolean;
    isPlaying: boolean;
    isStandby: boolean;
    showEnded: boolean;
    isBlackout: boolean;
    showLoop: boolean;
    currentIndex: number;
    totalSlides: number;
    progressPct: number;
    overallProgressPct: number;
    overallProgressLabel: string;
    slideCounterLabel: string;
    currentSlide: PresenterSlidePreview | null;
    nextSlide: PresenterSlidePreview | null;
    isCurrentFavorite: boolean;
    canFavoriteCurrent: boolean;
    canCurateCurrent: boolean;
    currentTrackName: string;
    trackPositionLabel: string;
    hasAudio: boolean;
    hasMultipleTracks: boolean;
    isMuted: boolean;
    volume: number;
    overviewOpen: boolean;
    testPatternOpen: boolean;
    setupOpen: boolean;
    isFullscreen: boolean;
    titleStyle: TitleStyle;
    titleFont: TitleFontStyle;
    titleColors: TitleStyleColorConfig;
    routeMapShowDistance: boolean;
    notice: PresenterNotice | null;
    updatedAt: number;
}

export interface PresenterOutlinePayload {
    outlineSlides: PresenterOutlineSlide[];
    chapters: PresenterChapterItem[];
    presenterNotes: Record<string, string>;
    mediaCaptions: Record<string, string>;
    updatedAt: number;
}

export type PresenterMessage =
    | { type: 'REQUEST_STATE' }
    | { type: 'STATE'; payload: PresenterSnapshot }
    | { type: 'OUTLINE'; payload: PresenterOutlinePayload }
    | { type: 'DISCONNECT' }
    | { type: 'CLIENT_BYE' }
    | { type: 'COMMAND'; command: PresenterCommand };

export function isPresenterChannelSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function';
}

export function getPresenterHref(): string {
    if (typeof window === 'undefined') return '?view=presenter';
    const url = new URL(window.location.href);
    url.search = '?view=presenter';
    url.hash = '';
    return url.toString();
}

export function getMainAppHref(): string {
    if (typeof window === 'undefined') return '/';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    return url.toString();
}

type ExtendedScreen = Screen & {
    isExtended?: boolean;
    addEventListener?: (type: string, listener: EventListener) => void;
    removeEventListener?: (type: string, listener: EventListener) => void;
};

/**
 * Returns true if the browser detects multiple extended monitors (Chromium),
 * false for single or mirrored screens, or null if unsupported (Firefox/Safari).
 */
export function getScreenExtendedState(): boolean | null {
    if (typeof window === 'undefined' || !window.screen) return null;
    const screen = window.screen as ExtendedScreen;
    return typeof screen.isExtended === 'boolean' ? screen.isExtended : null;
}

export function subscribeScreenExtendedChange(
    callback: (state: boolean | null) => void
): () => void {
    if (typeof window === 'undefined' || !window.screen) return () => {};
    const screen = window.screen as ExtendedScreen;
    if (typeof screen.addEventListener !== 'function') return () => {};
    const handleChange = () => callback(getScreenExtendedState());
    screen.addEventListener('change', handleChange);
    return () => screen.removeEventListener?.('change', handleChange);
}

/**
 * Opens the Presenter View in a new tab using a temporary anchor click
 * (invoked inside a user gesture) rather than window.open.
 */
export function openPresenterTab(): void {
    if (typeof document === 'undefined') return;
    const link = document.createElement('a');
    link.href = getPresenterHref();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
}

export function buildPresenterSlidePreview(
    slide: SequenceSlide | null,
    mediaRotations: Record<string, MediaRotation>,
    mediaDates: Record<string, string>,
    mediaCaptions?: Record<string, string>
): PresenterSlidePreview | null {
    if (!slide) return null;
    const exifDate =
        slide.type === 'image' ? mediaDates[slide.slideKey] || slide.exifDate || '' : '';
    const caption = mediaCaptions?.[slide.slideKey]?.trim() || undefined;

    return {
        slideKey: slide.slideKey,
        type: slide.type,
        title: slide.title,
        subtitle: slide.subtitle,
        url: slide.url,
        bgUrl: slide.bgUrl,
        name: slide.name,
        caption,
        themeId: slide.themeId,
        themeTitle: slide.themeTitle,
        exifDate: exifDate || undefined,
        photoCount: slide.photoCount,
        videoCount: slide.videoCount,
        rotation: mediaRotations[slide.slideKey] ?? 0,
        mediaNumber: slide.mediaNumber,
        mediaTotal: slide.mediaTotal,
        durationSec:
            slide.type === 'video'
                ? slide.durationSec
                : Math.round(slide.durationMs / 100) / 10,
        fromCoords: slide.fromCoords,
        toCoords: slide.toCoords,
        fromLabel: slide.fromLabel,
        toLabel: slide.toLabel,
        distanceKm: slide.distanceKm,
        visitedCoords: slide.visitedCoords,
    };
}

export function buildPresenterOutline(
    sequence: SequenceSlide[],
    mediaRotations: Record<string, MediaRotation>,
    favoriteKeySet: Set<string>,
    presenterNotes: Record<string, string>
): { outlineSlides: PresenterOutlineSlide[]; chapters: PresenterChapterItem[] } {
    const chapters: PresenterChapterItem[] = [];
    const chapterIndexById = new Map<string, number>();

    const outlineSlides: PresenterOutlineSlide[] = sequence.map((slide, index) => {
        const note = presenterNotes[slide.slideKey];
        if (slide.themeIndex >= 0 && slide.themeId) {
            const existingIdx = chapterIndexById.get(slide.themeId);
            if (existingIdx !== undefined) {
                chapters[existingIdx].count += 1;
            } else {
                chapterIndexById.set(slide.themeId, chapters.length);
                chapters.push({
                    themeId: slide.themeId,
                    themeIndex: slide.themeIndex,
                    themeTitle: slide.themeTitle,
                    startIndex: index,
                    count: 1,
                });
            }
        }
        return {
            index,
            slideKey: slide.slideKey,
            type: slide.type,
            title: slide.title,
            name: slide.name,
            themeId: slide.themeId,
            themeIndex: slide.themeIndex,
            themeTitle: slide.themeTitle,
            url: slide.url,
            bgUrl: slide.bgUrl,
            rotation: mediaRotations[slide.slideKey] ?? 0,
            mediaNumber: slide.mediaNumber,
            mediaTotal: slide.mediaTotal,
            isFavorite: favoriteKeySet.has(slide.slideKey),
            hasNote: Boolean(note && note.trim().length > 0),
            durationSec:
                slide.type === 'video'
                    ? slide.durationSec
                    : Math.round(slide.durationMs / 100) / 10,
        };
    });

    return { outlineSlides, chapters };
}
