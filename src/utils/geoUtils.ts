import { GeoCoords, ThemeGroup } from '@/types/player';

export const MIN_ROUTE_DISTANCE_KM = 5;

const EARTH_RADIUS_KM = 6371;

export interface ChapterLocationEntry {
    themeId: string;
    title: string;
    coords: GeoCoords | null;
    pointCount: number;
}

export interface ChapterLocationSummary {
    byThemeId: Record<string, GeoCoords>;
    entries: ChapterLocationEntry[];
    chaptersWithGps: number;
    totalActiveChapters: number;
}

function toRad(deg: number): number {
    return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: GeoCoords, b: GeoCoords): number {
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const sinLat = Math.sin(dLat / 2);
    const sinLon = Math.sin(dLon / 2);
    const h =
        sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function median(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Robust chapter centroid using component-wise median to ignore occasional GPS outliers.
 * Uses circular median handling near the antimeridian (±180°).
 */
export function computeMedianCoords(points: GeoCoords[]): GeoCoords | null {
    if (points.length === 0) return null;
    if (points.length === 1) return points[0];

    const lats = points.map((p) => p.lat);
    const lons = points.map((p) => p.lon);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);

    let lon: number;
    if (maxLon - minLon > 180) {
        const shifted = lons.map((v) => (v < 0 ? v + 360 : v));
        const med = median(shifted);
        lon = med > 180 ? med - 360 : med;
    } else {
        lon = median(lons);
    }

    return { lat: median(lats), lon };
}

export function computeChapterLocations(
    themes: ThemeGroup[],
    mediaCoords: Record<string, GeoCoords>,
    hiddenKeys?: Set<string>
): ChapterLocationSummary {
    const byThemeId: Record<string, GeoCoords> = {};
    const entries: ChapterLocationEntry[] = [];
    let chaptersWithGps = 0;
    let totalActiveChapters = 0;

    for (const theme of themes) {
        if (!theme.enabled) continue;
        const visibleItems = hiddenKeys
            ? theme.items.filter((item) => !hiddenKeys.has(item.key))
            : theme.items;
        if (visibleItems.length === 0) continue;

        totalActiveChapters += 1;
        const points: GeoCoords[] = [];
        for (const item of visibleItems) {
            const coord = mediaCoords[item.key];
            if (coord) points.push(coord);
        }

        const coords = computeMedianCoords(points);
        if (coords) {
            byThemeId[theme.id] = coords;
            chaptersWithGps += 1;
        }
        entries.push({
            themeId: theme.id,
            title: theme.customTitle || theme.rawName,
            coords,
            pointCount: points.length,
        });
    }

    return {
        byThemeId,
        entries,
        chaptersWithGps,
        totalActiveChapters,
    };
}

export function formatDistanceKm(km: number): string {
    if (km >= 100) return `${Math.round(km).toLocaleString()} km`;
    if (km >= 10) return `${Math.round(km)} km`;
    return `${km.toFixed(1)} km`;
}
