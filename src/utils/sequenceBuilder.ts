import { Lang, getCollatorForLang, getMessages } from '@/i18n';
import {
    GeoCoords,
    PlayerSettings,
    SequenceSlide,
    ThemeGroup,
    ThemePresetOverride,
} from '@/types/player';
import {
    MIN_ROUTE_DISTANCE_KM,
    computeChapterLocations,
    haversineDistanceKm,
} from '@/utils/geoUtils';

export const DEFAULT_UNKNOWN_VIDEO_ESTIMATE_SEC = 15;

export function getActiveThemes(
    themes: ThemeGroup[],
    hiddenKeys?: Set<string>
): ThemeGroup[] {
    return themes
        .filter((t) => t.enabled)
        .map((t) => ({
            ...t,
            items:
                hiddenKeys && hiddenKeys.size > 0
                    ? t.items.filter((i) => !hiddenKeys.has(i.key))
                    : t.items,
        }))
        .filter((t) => t.items.length > 0);
}

export function getEffectiveVideoDurationSec(
    knownDurationSec: number | undefined,
    videoMaxDuration: number
): number {
    const rawSec =
        knownDurationSec && Number.isFinite(knownDurationSec) && knownDurationSec > 0
            ? knownDurationSec
            : DEFAULT_UNKNOWN_VIDEO_ESTIMATE_SEC;
    return videoMaxDuration > 0 ? Math.min(rawSec, videoMaxDuration) : rawSec;
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
    const out = [...arr];
    let state = (seed >>> 0) || 1;
    const nextRand = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

export function sortThemeItems(
    items: ThemeGroup['items'],
    mediaSort: PlayerSettings['mediaSort'],
    manualOrder?: string[],
    mediaTimestamps?: Record<string, number>,
    lang: Lang = 'en'
): ThemeGroup['items'] {
    const collator = getCollatorForLang(lang);
    const compareDefault = (a: ThemeGroup['items'][number], b: ThemeGroup['items'][number]) => {
        if (mediaSort === 'date') {
            const tsA = mediaTimestamps?.[a.key] ?? a.file?.lastModified ?? Number.MAX_SAFE_INTEGER;
            const tsB = mediaTimestamps?.[b.key] ?? b.file?.lastModified ?? Number.MAX_SAFE_INTEGER;
            if (tsA !== tsB) return tsA - tsB;
        }
        return collator.compare(a.name, b.name);
    };

    const sortedDefault = [...items].sort(compareDefault);
    if (!manualOrder || manualOrder.length === 0) {
        return sortedDefault;
    }

    const posMap = new Map<string, number>();
    manualOrder.forEach((key, idx) => {
        if (!posMap.has(key)) posMap.set(key, idx);
    });

    return sortedDefault.sort((a, b) => {
        const pA = posMap.get(a.key);
        const pB = posMap.get(b.key);
        if (pA !== undefined && pB !== undefined) return pA - pB;
        if (pA !== undefined) return -1;
        if (pB !== undefined) return 1;
        return compareDefault(a, b);
    });
}

function buildMediaSlide(
    media: ThemeGroup['items'][number],
    meta: {
        themeId: string;
        themeRawName: string;
        themeIndex: number;
        themeTitle: string;
        mediaNumber: number;
        mediaTotal: number;
    },
    settings: PlayerSettings,
    favoriteKeys?: Set<string>
): SequenceSlide {
    const isFav = media.type === 'image' && Boolean(favoriteKeys?.has(media.key));
    return {
        slideKey: media.key,
        type: media.type,
        url: media.url,
        name: media.name,
        durationSec: media.durationSec,
        exifDate: media.exifDate,
        themeId: meta.themeId,
        themeRawName: meta.themeRawName,
        themeIndex: meta.themeIndex,
        themeTitle: meta.themeTitle,
        mediaNumber: meta.mediaNumber,
        mediaTotal: meta.mediaTotal,
        durationMs: settings.slideDuration * 1000 * (isFav ? 2 : 1),
    };
}

export function buildSequence(
    themes: ThemeGroup[],
    settings: PlayerSettings,
    hiddenKeys?: Set<string>,
    shuffleSeed = 1,
    mediaTimestamps?: Record<string, number>,
    favoriteKeys?: Set<string>,
    chapterMediaOrders?: Record<string, string[]>,
    lang: Lang = 'en',
    mediaCoords?: Record<string, GeoCoords>
): SequenceSlide[] {
    const msgs = getMessages(lang);
    const seq: SequenceSlide[] = [];
    const activeThemes = getActiveThemes(themes, hiddenKeys);
    if (!activeThemes.length) return seq;

    const firstImage = activeThemes.flatMap((t) => t.items).find((i) => i.type === 'image');
    const firstBgUrl = firstImage ? firstImage.url : '';

    if (settings.introEnabled) {
        const introTitle = settings.introTitle.trim() || msgs.defaults.presentationFallback;
        seq.push({
            slideKey: 'intro',
            type: 'intro',
            title: introTitle,
            subtitle: settings.introSubtitle.trim(),
            bgUrl: firstBgUrl,
            themeId: '__intro__',
            themeIndex: -1,
            themeTitle: introTitle,
            durationMs: settings.introDuration * 1000,
        });
    }

    if (settings.slideShuffle === 'all') {
        const combined = activeThemes.flatMap((theme, tIdx) => {
            const displayTitle = theme.customTitle.trim() || theme.rawName;
            return theme.items.map((media) => ({
                media,
                themeId: theme.id,
                themeRawName: theme.rawName,
                themeIndex: tIdx,
                themeTitle: displayTitle,
            }));
        });
        const shuffled = seededShuffle(combined, shuffleSeed);
        shuffled.forEach((entry, idx) => {
            seq.push(
                buildMediaSlide(
                    entry.media,
                    {
                        themeId: entry.themeId,
                        themeRawName: entry.themeRawName,
                        themeIndex: entry.themeIndex,
                        themeTitle: entry.themeTitle,
                        mediaNumber: idx + 1,
                        mediaTotal: shuffled.length,
                    },
                    settings,
                    favoriteKeys
                )
            );
        });
    } else {
        const shouldBuildMaps =
            settings.routeMapsEnabled && Boolean(mediaCoords && Object.keys(mediaCoords).length > 0);
        const chapterLocations = shouldBuildMaps
            ? computeChapterLocations(activeThemes, mediaCoords!, hiddenKeys)
            : null;
        const visitedCoords: GeoCoords[] = [];
        let lastGpsCoords: GeoCoords | null = null;
        let lastGpsLabel = '';

        activeThemes.forEach((theme, tIdx) => {
            const displayTitle = theme.customTitle.trim() || theme.rawName;
            const manualOrder = chapterMediaOrders?.[theme.rawName];
            const baseItems = sortThemeItems(
                theme.items,
                settings.mediaSort,
                manualOrder,
                mediaTimestamps,
                lang
            );
            const orderedItems =
                settings.slideShuffle === 'theme'
                    ? seededShuffle(baseItems, shuffleSeed + tIdx * 997)
                    : baseItems;
            const pCount = orderedItems.filter((i) => i.type === 'image').length;
            const vCount = orderedItems.filter((i) => i.type === 'video').length;
            const themeFirstImg = orderedItems.find((i) => i.type === 'image');

            if (chapterLocations) {
                const currCoords = chapterLocations.byThemeId[theme.id];
                if (currCoords) {
                    if (lastGpsCoords) {
                        const distKm = haversineDistanceKm(lastGpsCoords, currCoords);
                        if (distKm > MIN_ROUTE_DISTANCE_KM) {
                            seq.push({
                                slideKey: `map:${theme.id}`,
                                type: 'map',
                                title: `${lastGpsLabel} → ${displayTitle}`,
                                fromCoords: lastGpsCoords,
                                toCoords: currCoords,
                                fromLabel: lastGpsLabel,
                                toLabel: displayTitle,
                                distanceKm: distKm,
                                visitedCoords: [...visitedCoords],
                                themeId: theme.id,
                                themeRawName: theme.rawName,
                                themeIndex: tIdx,
                                themeTitle: displayTitle,
                                durationMs: settings.routeMapDuration * 1000,
                            });
                        }
                    }
                    visitedCoords.push(currCoords);
                    lastGpsCoords = currCoords;
                    lastGpsLabel = displayTitle;
                }
            }

            if (settings.titleEnabled) {
                seq.push({
                    slideKey: `title:${theme.id}`,
                    type: 'title',
                    title: displayTitle,
                    photoCount: pCount,
                    videoCount: vCount,
                    bgUrl: themeFirstImg ? themeFirstImg.url : '',
                    themeId: theme.id,
                    themeRawName: theme.rawName,
                    themeIndex: tIdx,
                    themeTitle: displayTitle,
                    durationMs: settings.titleDuration * 1000,
                });
            }

            orderedItems.forEach((media, mIdx) => {
                seq.push(
                    buildMediaSlide(
                        media,
                        {
                            themeId: theme.id,
                            themeRawName: theme.rawName,
                            themeIndex: tIdx,
                            themeTitle: displayTitle,
                            mediaNumber: mIdx + 1,
                            mediaTotal: orderedItems.length,
                        },
                        settings,
                        favoriteKeys
                    )
                );
            });
        });
    }

    if (settings.outroEnabled) {
        const outroTitle = settings.outroTitle.trim() || msgs.defaults.outroTitle;
        const lastImage = [...activeThemes]
            .reverse()
            .flatMap((t) => [...t.items].reverse())
            .find((i) => i.type === 'image');
        seq.push({
            slideKey: 'outro',
            type: 'outro',
            title: outroTitle,
            subtitle: settings.outroSubtitle.trim(),
            bgUrl: lastImage ? lastImage.url : firstBgUrl,
            themeId: '__outro__',
            themeIndex: -1,
            themeTitle: outroTitle,
            durationMs: settings.outroDuration * 1000,
        });
    }

    return seq;
}

export function estimateTotalDurationSec(
    themes: ThemeGroup[],
    settings: PlayerSettings,
    videoDurations: Record<string, number>,
    hiddenKeys?: Set<string>,
    favoriteKeys?: Set<string>,
    mediaCoords?: Record<string, GeoCoords>
): number {
    const activeThemes = getActiveThemes(themes, hiddenKeys);
    if (!activeThemes.length) return 0;

    let total = 0;
    if (settings.introEnabled) total += settings.introDuration;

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
                if (lastGpsCoords && haversineDistanceKm(lastGpsCoords, currCoords) > MIN_ROUTE_DISTANCE_KM) {
                    total += settings.routeMapDuration;
                }
                lastGpsCoords = currCoords;
            }
        }
        if (settings.titleEnabled && settings.slideShuffle !== 'all') {
            total += settings.titleDuration;
        }
        for (const item of theme.items) {
            if (item.type === 'image') {
                const isFav = Boolean(favoriteKeys?.has(item.key));
                total += settings.slideDuration * (isFav ? 2 : 1);
            } else {
                total += getEffectiveVideoDurationSec(
                    videoDurations[item.key] ?? item.durationSec,
                    settings.videoMaxDuration
                );
            }
        }
    }

    if (settings.outroEnabled) total += settings.outroDuration;
    return total;
}

export function extractThemeOverrides(themes: ThemeGroup[]): ThemePresetOverride[] {
    return themes.map((t, index) => ({
        rawName: t.rawName,
        customTitle: t.customTitle,
        enabled: t.enabled,
        order: index,
    }));
}

export function applyThemeOverrides(
    themes: ThemeGroup[],
    overrides?: ThemePresetOverride[]
): ThemeGroup[] {
    if (!overrides || !overrides.length) return themes;

    const byRawName = new Map(overrides.map((o) => [o.rawName.toLowerCase(), o]));
    const updated = themes.map((theme, originalIndex) => {
        const match = byRawName.get(theme.rawName.toLowerCase());
        if (!match) {
            return { theme, order: overrides.length + originalIndex };
        }
        return {
            theme: {
                ...theme,
                customTitle: match.customTitle,
                enabled: match.enabled,
            },
            order: match.order,
        };
    });

    updated.sort((a, b) => a.order - b.order);
    return updated.map((entry) => entry.theme);
}

export function findPreservedSlideIndex(
    newSequence: SequenceSlide[],
    previousSlide: SequenceSlide | null
): number {
    if (!newSequence.length || !previousSlide) return 0;

    // 1. Exact media / title / intro key match
    const exactIdx = newSequence.findIndex((s) => s.slideKey === previousSlide.slideKey);
    if (exactIdx !== -1) return exactIdx;

    // 2. Same theme start (title card or first media of that theme)
    const themeIdx = newSequence.findIndex((s) => s.themeId === previousSlide.themeId);
    if (themeIdx !== -1) return themeIdx;

    // 3. Fallback to first slide
    return 0;
}
