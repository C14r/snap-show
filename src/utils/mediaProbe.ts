import { RefObject } from 'react';
import { Lang, formatExifTimestampForLang } from '@/i18n';
import { ThemeGroup } from '@/types/player';
import { readExifInfoFromFile } from '@/utils/exifDate';
import { probeVideoDuration } from '@/utils/mediaLoader';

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
    const videoItems = themes.flatMap((t) => t.items.filter((i) => i.type === 'video'));
    if (videoItems.length > 0) {
        (async () => {
            for (const item of videoItems) {
                if (isStale(runId)) return;
                const dur = await probeVideoDuration(item.url);
                if (isStale(runId)) return;
                if (dur !== null) {
                    onVideoDuration(item.key, dur);
                }
            }
        })();
    }

    const imageItems = themes.flatMap((t) =>
        t.items.filter((i) => i.type === 'image' && i.file)
    );
    if (imageItems.length > 0) {
        (async () => {
            const batch: Record<string, string> = {};
            let count = 0;
            for (const item of imageItems) {
                if (isStale(runId)) return;
                if (!item.file) continue;
                const info = await readExifInfoFromFile(item.file);
                if (isStale(runId)) return;
                if (info) {
                    batch[item.key] = formatExifTimestampForLang(
                        info.timestampMs,
                        langRef.current
                    );
                    mediaTimestampsRef.current[item.key] = info.timestampMs;
                    count += 1;
                    if (count % 12 === 0) {
                        onMediaDatesBatch({ ...batch });
                    }
                }
            }
            if (Object.keys(batch).length > 0 && !isStale(runId)) {
                onMediaDatesBatch(batch);
            }
        })();
    }
}
