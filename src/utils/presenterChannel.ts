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

export type PresenterCommand = 'togglePlay' | 'prev' | 'next' | 'toggleBlackout' | 'restart';

export interface PresenterSlidePreview {
    slideKey: string;
    type: SequenceSlide['type'];
    title?: string;
    subtitle?: string;
    url?: string;
    bgUrl?: string;
    name?: string;
    themeTitle: string;
    exifDate?: string;
    photoCount?: number;
    videoCount?: number;
    rotation: MediaRotation;
    mediaNumber?: number;
    mediaTotal?: number;
    fromCoords?: GeoCoords;
    toCoords?: GeoCoords;
    fromLabel?: string;
    toLabel?: string;
    distanceKm?: number;
    visitedCoords?: GeoCoords[];
}

export interface PresenterSnapshot {
    lang: Lang;
    isStarted: boolean;
    isPlaying: boolean;
    isStandby: boolean;
    showEnded: boolean;
    isBlackout: boolean;
    showLoop: boolean;
    progressPct: number;
    overallProgressPct: number;
    overallProgressLabel: string;
    slideCounterLabel: string;
    currentSlide: PresenterSlidePreview | null;
    nextSlide: PresenterSlidePreview | null;
    titleStyle: TitleStyle;
    titleFont: TitleFontStyle;
    titleColors: TitleStyleColorConfig;
    routeMapShowDistance: boolean;
    updatedAt: number;
}

export type PresenterMessage =
    | { type: 'REQUEST_STATE' }
    | { type: 'STATE'; payload: PresenterSnapshot }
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

export function subscribeScreenExtendedChange(callback: (state: boolean | null) => void): () => void {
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
    mediaDates: Record<string, string>
): PresenterSlidePreview | null {
    if (!slide) return null;
    const exifDate =
        slide.type === 'image' ? mediaDates[slide.slideKey] || slide.exifDate || '' : '';

    return {
        slideKey: slide.slideKey,
        type: slide.type,
        title: slide.title,
        subtitle: slide.subtitle,
        url: slide.url,
        bgUrl: slide.bgUrl,
        name: slide.name,
        themeTitle: slide.themeTitle,
        exifDate: exifDate || undefined,
        photoCount: slide.photoCount,
        videoCount: slide.videoCount,
        rotation: mediaRotations[slide.slideKey] ?? 0,
        mediaNumber: slide.mediaNumber,
        mediaTotal: slide.mediaTotal,
        fromCoords: slide.fromCoords,
        toCoords: slide.toCoords,
        fromLabel: slide.fromLabel,
        toLabel: slide.toLabel,
        distanceKm: slide.distanceKm,
        visitedCoords: slide.visitedCoords,
    };
}
