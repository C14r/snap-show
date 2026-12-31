import { RefObject } from 'react';
import { Lang, formatExifTimestampForLang } from '@/i18n';
import { AudioTrack, GeoCoords, ThemeGroup } from '@/types/player';
import { readExifInfoFromFile } from '@/utils/exifDate';
import { probeVideoDuration } from '@/utils/mediaLoader';

const VIDEO_PROBE_CONCURRENCY = 2;
const AUDIO_PROBE_CONCURRENCY = 2;
const EXIF_PROBE_CONCURRENCY = 4;
const EXIF_BATCH_SIZE = 16;

function probeAudioDuration(url: string, timeoutMs = 6000): Promise<number | null> {
    return new Promise((resolve) => {
        const audio = new Audio();
        let settled = false;
        const finish = (value: number | null) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            audio.onloadedmetadata = null;
            audio.onerror = null;
            audio.src = '';
            resolve(value);
        };
        const timer = window.setTimeout(() => finish(null), timeoutMs);
        audio.preload = 'metadata';
        audio.onloadedmetadata = () => {
            const dur = audio.duration;
            finish(Number.isFinite(dur) && dur > 0 ? dur : null);
        };
        audio.onerror = () => finish(null);
        audio.src = url;
    });
}

async function runWithConcurrency<T>(
    items: T[],
    concurrency: number,
    isCancelled: () => boolean,
    worker: (item: T) => Promise<void>
): Promise<void> {
    let cursor = 0;
    const workerCount = Math.min(concurrency, items.length);
    const workers = Array.from({ length: workerCount }, async () => {
        while (!isCancelled()) {
            const idx = cursor;
            cursor += 1;
            if (idx >= items.length) return;
            await worker(items[idx]);
        }
    });
    await Promise.all(workers);
}

export function startMediaMetadataProbing({
    themes,
    audioFiles,
    runId,
    isStale,
    langRef,
    mediaTimestampsRef,
    onVideoDuration,
    onAudioDuration,
    onMediaDatesBatch,
    onMediaCoordsBatch,
}: {
    themes: ThemeGroup[];
    audioFiles?: AudioTrack[];
    runId: number;
    isStale: (id: number) => boolean;
    langRef: RefObject<Lang>;
    mediaTimestampsRef: RefObject<Record<string, number>>;
    onVideoDuration: (key: string, durationSec: number) => void;
    onAudioDuration?: (key: string, durationSec: number) => void;
    onMediaDatesBatch: (batch: Record<string, string>) => void;
    onMediaCoordsBatch?: (batch: Record<string, GeoCoords>) => void;
}): void {
    const cancelled = () => isStale(runId);

    const videoItems = themes.flatMap((t) => t.items.filter((i) => i.type === 'video'));
    if (videoItems.length > 0) {
        void runWithConcurrency(videoItems, VIDEO_PROBE_CONCURRENCY, cancelled, async (item) => {
            const dur = await probeVideoDuration(item.url);
            if (cancelled() || dur === null) return;
            onVideoDuration(item.key, dur);
        });
    }

    if (audioFiles && audioFiles.length > 0 && onAudioDuration) {
        void runWithConcurrency(audioFiles, AUDIO_PROBE_CONCURRENCY, cancelled, async (track) => {
            const dur = await probeAudioDuration(track.url);
            if (cancelled() || dur === null) return;
            onAudioDuration(track.relativePath || track.name, dur);
        });
    }

    const imageItems = themes.flatMap((t) =>
        t.items.filter((i) => i.type === 'image' && i.file)
    );
    if (imageItems.length > 0) {
        let pendingDates: Record<string, string> = {};
        let pendingDatesCount = 0;
        let pendingCoords: Record<string, GeoCoords> = {};
        let pendingCoordsCount = 0;

        const flushBatch = () => {
            if (cancelled()) return;
            if (pendingDatesCount > 0) {
                const out = pendingDates;
                pendingDates = {};
                pendingDatesCount = 0;
                onMediaDatesBatch(out);
            }
            if (pendingCoordsCount > 0 && onMediaCoordsBatch) {
                const out = pendingCoords;
                pendingCoords = {};
                pendingCoordsCount = 0;
                onMediaCoordsBatch(out);
            }
        };

        void runWithConcurrency(
            imageItems,
            EXIF_PROBE_CONCURRENCY,
            cancelled,
            async (item) => {
                if (!item.file) return;
                const info = await readExifInfoFromFile(item.file);
                if (cancelled() || !info) return;
                if (info.timestampMs !== undefined) {
                    pendingDates[item.key] = formatExifTimestampForLang(
                        info.timestampMs,
                        langRef.current
                    );
                    mediaTimestampsRef.current[item.key] = info.timestampMs;
                    pendingDatesCount += 1;
                }
                if (info.coords && onMediaCoordsBatch) {
                    pendingCoords[item.key] = info.coords;
                    pendingCoordsCount += 1;
                }
                if (
                    pendingDatesCount >= EXIF_BATCH_SIZE ||
                    pendingCoordsCount >= EXIF_BATCH_SIZE
                ) {
                    flushBatch();
                }
            }
        ).then(() => {
            flushBatch();
        });
    }
}
