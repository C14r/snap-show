import { RefObject } from 'react';
import { Lang, formatExifTimestampForLang } from '@/i18n';
import { ThemeGroup } from '@/types/player';
import { readExifInfoFromFile } from '@/utils/exifDate';
import { probeVideoDuration } from '@/utils/mediaLoader';

const VIDEO_PROBE_CONCURRENCY = 2;
const EXIF_PROBE_CONCURRENCY = 4;
const EXIF_BATCH_SIZE = 16;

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
    runId,
    isStale,
    langRef,
    mediaTimestampsRef,
    onVideoDuration,
    onMediaDatesBatch,
}: {
    themes: ThemeGroup[];
    runId: number;
    isStale: (id: number) => boolean;
    langRef: RefObject<Lang>;
    mediaTimestampsRef: RefObject<Record<string, number>>;
    onVideoDuration: (key: string, durationSec: number) => void;
    onMediaDatesBatch: (batch: Record<string, string>) => void;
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

    const imageItems = themes.flatMap((t) =>
        t.items.filter((i) => i.type === 'image' && i.file)
    );
    if (imageItems.length > 0) {
        let pendingBatch: Record<string, string> = {};
        let pendingCount = 0;

        const flushBatch = () => {
            if (pendingCount === 0 || cancelled()) return;
            const out = pendingBatch;
            pendingBatch = {};
            pendingCount = 0;
            onMediaDatesBatch(out);
        };

        void runWithConcurrency(
            imageItems,
            EXIF_PROBE_CONCURRENCY,
            cancelled,
            async (item) => {
                if (!item.file) return;
                const info = await readExifInfoFromFile(item.file);
                if (cancelled() || !info) return;
                pendingBatch[item.key] = formatExifTimestampForLang(
                    info.timestampMs,
                    langRef.current
                );
                mediaTimestampsRef.current[item.key] = info.timestampMs;
                pendingCount += 1;
                if (pendingCount >= EXIF_BATCH_SIZE) {
                    flushBatch();
                }
            }
        ).then(() => {
            flushBatch();
        });
    }
}
