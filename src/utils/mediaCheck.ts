import {
    getMimeTypeByFilename,
    yieldToMainThread,
} from '@/utils/fileUtils';
import {
    BLUR_MAX_EDGE,
    DHASH_H,
    DHASH_W,
    computeDHash,
    computeSharpness,
    decodeImageSource,
    hashHammingDistance,
} from '@/utils/imageAnalysis';

import { cacheThumbFromBitmap } from '@/utils/thumbCache';

export interface MediaCheckInput {
    key: string;
    type: 'image' | 'video';
    name: string;
    themeTitle: string;
    url: string;
    file?: File;
    sizeBytes?: number;
    mimeType?: string;
}

export interface MediaCheckItem {
    key: string;
    name: string;
    themeTitle: string;
    url: string;
    width: number;
    height: number;
}

export interface MediaCheckDuplicateGroup {
    id: string;
    matchType: 'exact' | 'similar';
    items: MediaCheckItem[];
}

export interface MediaCheckBlurryItem extends MediaCheckItem {
    sharpness: number;
}

export interface MediaCheckLargeFileItem {
    key: string;
    name: string;
    themeTitle: string;
    type: 'image' | 'video';
    sizeBytes: number;
    thresholdBytes: number;
}

export interface MediaCheckVideoIssueItem {
    key: string;
    name: string;
    themeTitle: string;
    mimeType: string;
    reason: 'codec' | 'loadError';
}

export interface MediaCheckReport {
    checkedCount: number;
    checkedPhotoCount: number;
    checkedVideoCount: number;
    skippedCount: number;
    hiddenSkippedCount: number;
    duplicateGroups: MediaCheckDuplicateGroup[];
    blurryItems: MediaCheckBlurryItem[];
    videoIssues: MediaCheckVideoIssueItem[];
    largeFiles: MediaCheckLargeFileItem[];
}

interface AnalyzedEntry extends MediaCheckItem {
    hashHi: number;
    hashLo: number;
    sharpness: number | null;
}

export interface RunMediaCheckOptions {
    items: MediaCheckInput[];
    hiddenSkippedCount: number;
    isCancelled: () => boolean;
    onProgress: (done: number, total: number) => void;
}

const SIMILAR_HAMMING_THRESHOLD = 6;
const BLUR_VARIANCE_THRESHOLD = 85;
export const LARGE_IMAGE_BYTES = 15 * 1024 * 1024;
export const LARGE_VIDEO_BYTES = 250 * 1024 * 1024;
const VIDEO_PROBE_TIMEOUT_MS = 4000;

function probeVideoPlayability(
    item: MediaCheckInput,
    isCancelled: () => boolean
): Promise<'ok' | 'codec' | 'loadError'> {
    const mimeType = getMimeTypeByFilename(item.name, item.mimeType);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    if (mimeType && video.canPlayType(mimeType) === '') {
        return Promise.resolve('codec');
    }

    return new Promise((resolve) => {
        let settled = false;

        const finish = (result: 'ok' | 'codec' | 'loadError') => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            video.onloadedmetadata = null;
            video.onerror = null;
            video.removeAttribute('src');
            video.load();
            resolve(result);
        };

        const timer = window.setTimeout(() => {
            finish('ok');
        }, VIDEO_PROBE_TIMEOUT_MS);

        if (isCancelled()) {
            finish('ok');
            return;
        }

        video.onloadedmetadata = () => {
            if (video.videoWidth > 0 && video.videoHeight > 0) {
                finish('ok');
            } else {
                finish('codec');
            }
        };

        video.onerror = () => {
            const code = video.error?.code;
            if (code === 3 || code === 4) {
                finish('codec');
            } else {
                finish('loadError');
            }
        };

        video.src = item.url;
        video.load();
    });
}

function buildDuplicateGroups(entries: AnalyzedEntry[]): MediaCheckDuplicateGroup[] {
    const n = entries.length;
    if (n < 2) return [];

    const parent = new Int32Array(n);
    for (let i = 0; i < n; i += 1) parent[i] = i;

    const find = (x: number): number => {
        let root = x;
        while (parent[root] !== root) root = parent[root];
        let curr = x;
        while (parent[curr] !== root) {
            const next = parent[curr];
            parent[curr] = root;
            curr = next;
        }
        return root;
    };

    const union = (a: number, b: number) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent[rb] = ra;
    };

    // Pigeonhole principle for Hamming distance <= 6 on a 64-bit dHash:
    // split into 7 chunks (6x9 bits + 1x10 bits). Any two hashes within distance 6
    // must share at least one identical chunk, avoiding O(n^2) comparisons on large libraries.
    const CHUNK_COUNT = 7;
    const getChunkKey = (hi: number, lo: number, chunkIdx: number): number => {
        if (chunkIdx === 0) return hi & 0x1ff; // bits 0..8
        if (chunkIdx === 1) return (hi >>> 9) & 0x1ff; // bits 9..17
        if (chunkIdx === 2) return (hi >>> 18) & 0x1ff; // bits 18..26
        if (chunkIdx === 3) return ((hi >>> 27) & 0x1f) | ((lo & 0xf) << 5); // bits 27..35
        if (chunkIdx === 4) return (lo >>> 4) & 0x1ff; // bits 36..44
        if (chunkIdx === 5) return (lo >>> 13) & 0x1ff; // bits 45..53
        return (lo >>> 22) & 0x3ff; // bits 54..63 (10 bits)
    };

    const tables: Array<Map<number, number[]>> = Array.from(
        { length: CHUNK_COUNT },
        () => new Map<number, number[]>()
    );
    const seenStamp = new Int32Array(n);

    for (let i = 0; i < n; i += 1) {
        const a = entries[i];
        const stamp = i + 1;
        for (let c = 0; c < CHUNK_COUNT; c += 1) {
            const key = getChunkKey(a.hashHi, a.hashLo, c);
            const bucket = tables[c].get(key);
            if (bucket) {
                for (let k = 0; k < bucket.length; k += 1) {
                    const j = bucket[k];
                    if (seenStamp[j] === stamp) continue;
                    seenStamp[j] = stamp;
                    const b = entries[j];
                    if (
                        hashHammingDistance(a.hashHi, a.hashLo, b.hashHi, b.hashLo) <=
                        SIMILAR_HAMMING_THRESHOLD
                    ) {
                        union(i, j);
                    }
                }
                bucket.push(i);
            } else {
                tables[c].set(key, [i]);
            }
        }
    }

    const buckets = new Map<number, AnalyzedEntry[]>();
    for (let i = 0; i < n; i += 1) {
        const root = find(i);
        const list = buckets.get(root);
        if (list) list.push(entries[i]);
        else buckets.set(root, [entries[i]]);
    }

    const groups: MediaCheckDuplicateGroup[] = [];
    for (const members of buckets.values()) {
        if (members.length < 2) continue;

        let allExact = true;
        for (let i = 0; i < members.length && allExact; i += 1) {
            for (let j = i + 1; j < members.length; j += 1) {
                const a = members[i];
                const b = members[j];
                if (hashHammingDistance(a.hashHi, a.hashLo, b.hashHi, b.hashLo) > 0) {
                    allExact = false;
                    break;
                }
            }
        }

        members.sort((a, b) => {
            const areaDiff = b.width * b.height - a.width * a.height;
            if (areaDiff !== 0) return areaDiff;
            return a.name.localeCompare(b.name);
        });

        groups.push({
            id: members.map((m) => m.key).join('|'),
            matchType: allExact ? 'exact' : 'similar',
            items: members.map(({ key, name, themeTitle, url, width, height }) => ({
                key,
                name,
                themeTitle,
                url,
                width,
                height,
            })),
        });
    }

    groups.sort((a, b) => {
        if (a.matchType !== b.matchType) return a.matchType === 'exact' ? -1 : 1;
        return b.items.length - a.items.length;
    });

    return groups;
}

export async function runLocalMediaCheck({
    items,
    hiddenSkippedCount,
    isCancelled,
    onProgress,
}: RunMediaCheckOptions): Promise<MediaCheckReport | null> {
    const largeFiles: MediaCheckLargeFileItem[] = [];
    for (const item of items) {
        const sizeBytes = item.sizeBytes ?? 0;
        if (sizeBytes <= 0) continue;
        const thresholdBytes = item.type === 'video' ? LARGE_VIDEO_BYTES : LARGE_IMAGE_BYTES;
        if (sizeBytes >= thresholdBytes) {
            largeFiles.push({
                key: item.key,
                name: item.name,
                themeTitle: item.themeTitle,
                type: item.type,
                sizeBytes,
                thresholdBytes,
            });
        }
    }
    largeFiles.sort((a, b) => b.sizeBytes - a.sizeBytes);

    const hashCanvas = document.createElement('canvas');
    hashCanvas.width = DHASH_W;
    hashCanvas.height = DHASH_H;
    const hashCtx = hashCanvas.getContext('2d', { willReadFrequently: true });

    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = BLUR_MAX_EDGE;
    blurCanvas.height = BLUR_MAX_EDGE;
    const blurCtx = blurCanvas.getContext('2d', { willReadFrequently: true });

    const analyzed: AnalyzedEntry[] = [];
    const videoIssues: MediaCheckVideoIssueItem[] = [];
    let checkedVideoCount = 0;
    let skippedCount = 0;
    const total = items.length;
    let lastProgressAt = 0;

    onProgress(0, total);

    for (let i = 0; i < total; i += 1) {
        if (isCancelled()) return null;

        const item = items[i];
        if (item.type === 'video') {
            const mimeType = getMimeTypeByFilename(item.name, item.mimeType);
            try {
                const probeResult = await probeVideoPlayability(item, isCancelled);
                if (isCancelled()) return null;
                checkedVideoCount += 1;
                if (probeResult !== 'ok') {
                    videoIssues.push({
                        key: item.key,
                        name: item.name,
                        themeTitle: item.themeTitle,
                        mimeType,
                        reason: probeResult,
                    });
                }
            } catch {
                skippedCount += 1;
            }
        } else if (!hashCtx || !blurCtx) {
            skippedCount += 1;
        } else {
            try {
                const decoded = await decodeImageSource(item.url, item.file);
                if (isCancelled()) {
                    decoded?.dispose();
                    return null;
                }
                if (!decoded) {
                    skippedCount += 1;
                } else {
                    try {
                        const { hashHi, hashLo } = computeDHash(decoded.source, hashCtx);
                        const sharpness = computeSharpness(
                            decoded.source,
                            decoded.width,
                            decoded.height,
                            blurCanvas,
                            blurCtx
                        );
                        // Reuse the already-decoded bitmap to populate thumbCache for free
                        await cacheThumbFromBitmap(
                            item.key,
                            decoded.source,
                            decoded.width,
                            decoded.height
                        );
                        analyzed.push({
                            key: item.key,
                            name: item.name,
                            themeTitle: item.themeTitle,
                            url: item.url,
                            width: decoded.width,
                            height: decoded.height,
                            hashHi,
                            hashLo,
                            sharpness,
                        });
                    } finally {
                        decoded.dispose();
                    }
                }
            } catch {
                skippedCount += 1;
            }
        }

        const done = i + 1;
        const now = performance.now();
        if (done === total || now - lastProgressAt >= 60) {
            lastProgressAt = now;
            onProgress(done, total);
        }

        if (i % 2 === 1) {
            await yieldToMainThread();
        }
    }

    if (isCancelled()) return null;

    const duplicateGroups = buildDuplicateGroups(analyzed);
    const blurryItems: MediaCheckBlurryItem[] = analyzed
        .filter(
            (entry): entry is AnalyzedEntry & { sharpness: number } =>
                entry.sharpness !== null && entry.sharpness < BLUR_VARIANCE_THRESHOLD
        )
        .sort((a, b) => a.sharpness - b.sharpness)
        .map(({ key, name, themeTitle, url, width, height, sharpness }) => ({
            key,
            name,
            themeTitle,
            url,
            width,
            height,
            sharpness,
        }));

    return {
        checkedCount: analyzed.length + checkedVideoCount,
        checkedPhotoCount: analyzed.length,
        checkedVideoCount,
        skippedCount,
        hiddenSkippedCount,
        duplicateGroups,
        blurryItems,
        videoIssues,
        largeFiles,
    };
}
