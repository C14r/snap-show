export interface MediaCheckInput {
    key: string;
    type: 'image' | 'video';
    name: string;
    themeTitle: string;
    url: string;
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

const DHASH_W = 9;
const DHASH_H = 8;
const SIMILAR_HAMMING_THRESHOLD = 6;
const BLUR_MAX_EDGE = 256;
const MIN_BLUR_DIMENSION = 200;
const MIN_FRAME_STDDEV = 10;
const BLUR_VARIANCE_THRESHOLD = 85;
export const LARGE_IMAGE_BYTES = 15 * 1024 * 1024;
export const LARGE_VIDEO_BYTES = 250 * 1024 * 1024;
const VIDEO_PROBE_TIMEOUT_MS = 4000;

const VIDEO_EXT_MIME: Record<string, string> = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    ogv: 'video/ogg',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
};

function inferVideoMimeType(name: string, explicitMime?: string): string {
    const trimmed = explicitMime?.trim();
    if (trimmed) return trimmed;
    const dot = name.lastIndexOf('.');
    if (dot >= 0 && dot < name.length - 1) {
        const ext = name.slice(dot + 1).toLowerCase();
        if (VIDEO_EXT_MIME[ext]) return VIDEO_EXT_MIME[ext];
    }
    return '';
}

function probeVideoPlayability(
    item: MediaCheckInput,
    isCancelled: () => boolean
): Promise<'ok' | 'codec' | 'loadError'> {
    const mimeType = inferVideoMimeType(item.name, item.mimeType);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    // Container/MIME explicitly unsupported by current browser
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
            // Avoid false positives when a large local video takes longer to probe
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
                // Audio-only or undecodable video stream (e.g. HEVC in Chromium without hardware decoder)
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

// Lookup table for fast 8-bit popcount
const POPCOUNT_8 = new Uint8Array(256);
for (let i = 1; i < 256; i += 1) {
    POPCOUNT_8[i] = POPCOUNT_8[i >> 1] + (i & 1);
}

function popcount32(x: number): number {
    const v = x >>> 0;
    return (
        POPCOUNT_8[v & 0xff] +
        POPCOUNT_8[(v >>> 8) & 0xff] +
        POPCOUNT_8[(v >>> 16) & 0xff] +
        POPCOUNT_8[(v >>> 24) & 0xff]
    );
}

function hammingDistance(a: AnalyzedEntry, b: AnalyzedEntry): number {
    return popcount32((a.hashHi ^ b.hashHi) >>> 0) + popcount32((a.hashLo ^ b.hashLo) >>> 0);
}

async function decodeSource(
    url: string
): Promise<{
    source: ImageBitmap | HTMLImageElement;
    width: number;
    height: number;
    dispose: () => void;
} | null> {
    if (typeof createImageBitmap === 'function') {
        try {
            const response = await fetch(url);
            if (response.ok) {
                const blob = await response.blob();
                let bitmap: ImageBitmap;
                try {
                    bitmap = await createImageBitmap(blob, {
                        imageOrientation: 'from-image',
                    });
                } catch {
                    bitmap = await createImageBitmap(blob);
                }
                return {
                    source: bitmap,
                    width: bitmap.width,
                    height: bitmap.height,
                    dispose: () => bitmap.close(),
                };
            }
        } catch {
            // Fall through to HTMLImageElement decoder
        }
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (w <= 0 || h <= 0) {
                resolve(null);
                return;
            }
            resolve({
                source: img,
                width: w,
                height: h,
                dispose: () => {
                    img.src = '';
                },
            });
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

function computeDHash(
    source: ImageBitmap | HTMLImageElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D
): { hashHi: number; hashLo: number } {
    ctx.clearRect(0, 0, DHASH_W, DHASH_H);
    ctx.drawImage(source, 0, 0, DHASH_W, DHASH_H);
    const data = ctx.getImageData(0, 0, DHASH_W, DHASH_H).data;

    let hi = 0;
    let lo = 0;
    let bitIndex = 0;

    for (let y = 0; y < DHASH_H; y += 1) {
        const rowOffset = y * DHASH_W;
        for (let x = 0; x < DHASH_W - 1; x += 1) {
            const i1 = (rowOffset + x) * 4;
            const i2 = (rowOffset + x + 1) * 4;
            const g1 = data[i1] * 0.299 + data[i1 + 1] * 0.587 + data[i1 + 2] * 0.114;
            const g2 = data[i2] * 0.299 + data[i2 + 1] * 0.587 + data[i2 + 2] * 0.114;
            if (g1 > g2) {
                if (bitIndex < 32) {
                    hi = (hi | (1 << bitIndex)) >>> 0;
                } else {
                    lo = (lo | (1 << (bitIndex - 32))) >>> 0;
                }
            }
            bitIndex += 1;
        }
    }

    return { hashHi: hi >>> 0, hashLo: lo >>> 0 };
}

function computeSharpness(
    source: ImageBitmap | HTMLImageElement,
    srcWidth: number,
    srcHeight: number,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D
): number | null {
    if (srcWidth < MIN_BLUR_DIMENSION || srcHeight < MIN_BLUR_DIMENSION) {
        return null;
    }

    const scale = Math.min(1, BLUR_MAX_EDGE / Math.max(srcWidth, srcHeight));
    const w = Math.max(16, Math.round(srcWidth * scale));
    const h = Math.max(16, Math.round(srcHeight * scale));

    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    ctx.drawImage(source, 0, 0, w, h);

    const data = ctx.getImageData(0, 0, w, h).data;
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i += 1) {
        const p = i * 4;
        gray[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
    }

    // Analyze central 80% region to ignore dark frames or letterboxing
    const xStart = Math.max(1, Math.floor(w * 0.1));
    const xEnd = Math.min(w - 2, Math.ceil(w * 0.9) - 1);
    const yStart = Math.max(1, Math.floor(h * 0.1));
    const yEnd = Math.min(h - 2, Math.ceil(h * 0.9) - 1);

    let count = 0;
    let sumGray = 0;
    let sumGraySq = 0;
    let sumLap = 0;
    let sumLapSq = 0;

    for (let y = yStart; y <= yEnd; y += 1) {
        const row = y * w;
        for (let x = xStart; x <= xEnd; x += 1) {
            const idx = row + x;
            const center = gray[idx];
            sumGray += center;
            sumGraySq += center * center;

            const lap =
                gray[idx - w] +
                gray[idx + w] +
                gray[idx - 1] +
                gray[idx + 1] -
                4 * center;
            sumLap += lap;
            sumLapSq += lap * lap;
            count += 1;
        }
    }

    if (count === 0) return null;

    const meanGray = sumGray / count;
    const grayVariance = sumGraySq / count - meanGray * meanGray;
    // Skip solid-color or near-flat graphic slides to avoid false positives
    if (Math.sqrt(Math.max(0, grayVariance)) < MIN_FRAME_STDDEV) {
        return null;
    }

    const meanLap = sumLap / count;
    return Math.max(0, sumLapSq / count - meanLap * meanLap);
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

    for (let i = 0; i < n; i += 1) {
        const a = entries[i];
        for (let j = i + 1; j < n; j += 1) {
            if (hammingDistance(a, entries[j]) <= SIMILAR_HAMMING_THRESHOLD) {
                union(i, j);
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
                if (hammingDistance(members[i], members[j]) > 0) {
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

function yieldToMainThread(): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, 0);
    });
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
            const mimeType = inferVideoMimeType(item.name, item.mimeType);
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
                const decoded = await decodeSource(item.url);
                if (isCancelled()) {
                    decoded?.dispose();
                    return null;
                }
                if (!decoded) {
                    skippedCount += 1;
                } else {
                    try {
                        const { hashHi, hashLo } = computeDHash(decoded.source, hashCanvas, hashCtx);
                        const sharpness = computeSharpness(
                            decoded.source,
                            decoded.width,
                            decoded.height,
                            blurCanvas,
                            blurCtx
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
        .filter((entry): entry is AnalyzedEntry & { sharpness: number } =>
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
