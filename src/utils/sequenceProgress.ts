import { Lang, formatRemainingTimeForLang } from '@/i18n';
import { SequenceSlide } from '@/types/player';
import { getEffectiveVideoDurationSec } from '@/utils/sequenceBuilder';

export function getUpcomingSlides(
    sequence: SequenceSlide[],
    currentIndex: number,
    count = 3
): SequenceSlide[] {
    if (!sequence.length || currentIndex < 0) return [];
    const list: SequenceSlide[] = [];
    for (let step = 1; step <= count; step += 1) {
        if (sequence.length <= step && step > 1) break;
        const idx = (currentIndex + step) % sequence.length;
        if (idx !== currentIndex) {
            list.push(sequence[idx]);
        }
    }
    return list;
}

export interface SequenceProgressBase {
    totalSec: number;
    elapsedBefore: number;
    activeSec: number;
    mediaCount: number;
    currentMediaPos: number;
}

/**
 * O(n) totals computed only when sequence, active slide index, or video durations change.
 */
export function calculateSequenceProgressBase({
    sequence,
    currentIndex,
    videoDurations,
    videoMaxDuration,
}: {
    sequence: SequenceSlide[];
    currentIndex: number;
    videoDurations: Record<string, number>;
    videoMaxDuration: number;
}): SequenceProgressBase | null {
    if (!sequence.length || currentIndex < 0 || currentIndex >= sequence.length) {
        return null;
    }

    const getSlideSec = (s: SequenceSlide) =>
        s.type === 'video'
            ? getEffectiveVideoDurationSec(
                  videoDurations[s.slideKey] ?? s.durationSec,
                  videoMaxDuration
              )
            : s.durationMs / 1000;

    let totalSec = 0;
    let elapsedBefore = 0;
    let mediaCount = 0;
    let currentMediaPos = 0;

    for (let i = 0; i < sequence.length; i += 1) {
        const s = sequence[i];
        const sec = getSlideSec(s);
        totalSec += sec;
        if (i < currentIndex) elapsedBefore += sec;
        if (s.type === 'image' || s.type === 'video') {
            mediaCount += 1;
            if (i <= currentIndex) currentMediaPos = mediaCount;
        }
    }

    return {
        totalSec,
        elapsedBefore,
        activeSec: getSlideSec(sequence[currentIndex]),
        mediaCount,
        currentMediaPos,
    };
}

/**
 * O(1) progress calculation run on every progress bar tick using cached sequence totals.
 */
export function formatOverallProgress(
    base: SequenceProgressBase | null,
    progressPct: number,
    lang: Lang
): { pct: number; label: string } {
    if (!base) {
        return { pct: 0, label: '' };
    }

    const elapsedSec =
        base.elapsedBefore +
        base.activeSec * (Math.max(0, Math.min(100, progressPct)) / 100);
    const remainingSec = Math.max(0, base.totalSec - elapsedSec);
    const pct = base.totalSec > 0 ? Math.min(100, (elapsedSec / base.totalSec) * 100) : 0;

    const parts: string[] = [];
    if (base.mediaCount > 0 && base.currentMediaPos > 0) {
        parts.push(`${base.currentMediaPos} / ${base.mediaCount}`);
    }
    if (remainingSec >= 1) {
        parts.push(formatRemainingTimeForLang(remainingSec, lang));
    }

    return { pct, label: parts.join(' · ') };
}

export function calculateOverallProgress({
    sequence,
    currentIndex,
    videoDurations,
    videoMaxDuration,
    progressPct,
    lang,
}: {
    sequence: SequenceSlide[];
    currentIndex: number;
    videoDurations: Record<string, number>;
    videoMaxDuration: number;
    progressPct: number;
    lang: Lang;
}): { pct: number; label: string } {
    const base = calculateSequenceProgressBase({
        sequence,
        currentIndex,
        videoDurations,
        videoMaxDuration,
    });
    return formatOverallProgress(base, progressPct, lang);
}
