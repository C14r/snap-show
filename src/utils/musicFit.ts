import { GeoCoords, PlayerSettings, ThemeGroup } from '@/types/player';
import {
    MIN_ROUTE_DISTANCE_KM,
    computeChapterLocations,
    haversineDistanceKm,
} from '@/utils/geoUtils';
import { getActiveThemes, getEffectiveVideoDurationSec } from '@/utils/sequenceBuilder';

export const MIN_FITTED_SLIDE_DURATION_SEC = 2;
export const MAX_FITTED_SLIDE_DURATION_SEC = 20;

export type MusicFitResult =
    | { status: 'noAudio' }
    | { status: 'noPhotos' }
    | { status: 'tooShort'; fixedDurationSec: number; totalAudioDurationSec: number }
    | {
          status: 'ok';
          slideDurationSec: number;
          rawSlideDurationSec: number;
          clamped: 'min' | 'max' | null;
      };

export function calculateFittedSlideDuration({
    themes,
    settings,
    videoDurations,
    totalAudioDurationSec,
    hiddenKeys,
    favoriteKeys,
    mediaCoords,
}: {
    themes: ThemeGroup[];
    settings: PlayerSettings;
    videoDurations: Record<string, number>;
    totalAudioDurationSec: number;
    hiddenKeys?: Set<string>;
    favoriteKeys?: Set<string>;
    mediaCoords?: Record<string, GeoCoords>;
}): MusicFitResult {
    if (!Number.isFinite(totalAudioDurationSec) || totalAudioDurationSec <= 0) {
        return { status: 'noAudio' };
    }

    const activeThemes = getActiveThemes(themes, hiddenKeys);
    let fixedDurationSec = 0;
    let photoUnits = 0;

    if (settings.introEnabled) fixedDurationSec += settings.introDuration;

    const shouldCountMaps =
        settings.routeMapsEnabled &&
        settings.slideShuffle !== 'all' &&
        Boolean(mediaCoords && Object.keys(mediaCoords).length > 0);
    const chapterLocations = shouldCountMaps
        ? computeChapterLocations(activeThemes, mediaCoords!, hiddenKeys)
        : null;
    let lastGpsCoords: GeoCoords | null = null;

    for (const theme of activeThemes) {
        if (chapterLocations) {
            const currCoords = chapterLocations.byThemeId[theme.id];
            if (currCoords) {
                if (
                    lastGpsCoords &&
                    haversineDistanceKm(lastGpsCoords, currCoords) > MIN_ROUTE_DISTANCE_KM
                ) {
                    fixedDurationSec += settings.routeMapDuration;
                }
                lastGpsCoords = currCoords;
            }
        }

        if (settings.titleEnabled && settings.slideShuffle !== 'all') {
            fixedDurationSec += settings.titleDuration;
        }

        for (const item of theme.items) {
            if (item.type === 'image') {
                photoUnits += favoriteKeys?.has(item.key) ? 2 : 1;
            } else {
                fixedDurationSec += getEffectiveVideoDurationSec(
                    videoDurations[item.key] ?? item.durationSec,
                    settings.videoMaxDuration
                );
            }
        }
    }

    if (settings.outroEnabled) fixedDurationSec += settings.outroDuration;

    if (photoUnits <= 0) {
        return { status: 'noPhotos' };
    }

    const remainingSec = totalAudioDurationSec - fixedDurationSec;
    if (remainingSec < photoUnits * MIN_FITTED_SLIDE_DURATION_SEC) {
        return {
            status: 'tooShort',
            fixedDurationSec,
            totalAudioDurationSec,
        };
    }

    const rawSlideDurationSec = remainingSec / photoUnits;
    let clamped: 'min' | 'max' | null = null;
    let slideDurationSec = rawSlideDurationSec;

    if (slideDurationSec < MIN_FITTED_SLIDE_DURATION_SEC) {
        slideDurationSec = MIN_FITTED_SLIDE_DURATION_SEC;
        clamped = 'min';
    } else if (slideDurationSec > MAX_FITTED_SLIDE_DURATION_SEC) {
        slideDurationSec = MAX_FITTED_SLIDE_DURATION_SEC;
        clamped = 'max';
    }

    slideDurationSec = Math.round(slideDurationSec * 10) / 10;

    return {
        status: 'ok',
        slideDurationSec,
        rawSlideDurationSec,
        clamped,
    };
}
