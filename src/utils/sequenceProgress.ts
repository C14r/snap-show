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
    if (!sequence.length || currentIndex < 0) {
        return { pct: 0, label: '' };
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

    const activeSec = getSlideSec(sequence[currentIndex]);
    const elapsedSec =
        elapsedBefore + activeSec * (Math.max(0, Math.min(100, progressPct)) / 100);
    const remainingSec = Math.max(0, totalSec - elapsedSec);
    const pct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;

    const parts: string[] = [];
    if (mediaCount > 0 && currentMediaPos > 0) {
        parts.push(`${currentMediaPos} / ${mediaCount}`);
    }
    if (remainingSec >= 1) {
        parts.push(formatRemainingTimeForLang(remainingSec, lang));
    }

    return { pct, label: parts.join(' · ') };
}
