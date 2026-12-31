const THUMB_MAX_WIDTH = 360;
const THUMB_QUALITY = 0.72;
const MAX_CONCURRENT_JOBS = 3;
const MAX_CACHED_THUMBS = 500;

const thumbUrlCache = new Map<string, string>();
const failedKeys = new Set<string>();
const fileSourceMap = new Map<string, File>();

interface QueuedTask {
    key: string;
    sourceUrl: string;
    file?: File;
    subscribers: number;
    promise: Promise<string | null>;
    resolve: (thumbUrl: string | null) => void;
    started: boolean;
}

interface PrewarmEntry {
    key: string;
    sourceUrl: string;
    file?: File;
}

const pendingTasks = new Map<string, QueuedTask>();
const taskQueue: QueuedTask[] = [];
let activeWorkers = 0;

// Low-priority idle prewarm queue state
let prewarmQueue: PrewarmEntry[] = [];
let prewarmPaused = false;
let prewarmActive = false;
let prewarmTimerId: number | null = null;
let prewarmIdleId: number | null = null;

type IdleDeadlineLike = { didTimeout: boolean; timeRemaining: () => number };
type RequestIdleFn = (cb: (deadline: IdleDeadlineLike) => void, opts?: { timeout: number }) => number;
type CancelIdleFn = (handle: number) => void;

function touchCacheEntry(key: string, url: string): void {
    thumbUrlCache.delete(key);
    thumbUrlCache.set(key, url);
}

function setCachedThumbUrlInternal(key: string, url: string): void {
    const existing = thumbUrlCache.get(key);
    if (existing && existing !== url) {
        try {
            URL.revokeObjectURL(existing);
        } catch {
            // Ignore revoke errors
        }
    }
    thumbUrlCache.delete(key);
    thumbUrlCache.set(key, url);

    while (thumbUrlCache.size > MAX_CACHED_THUMBS) {
        const oldestKey = thumbUrlCache.keys().next().value;
        if (oldestKey === undefined) break;
        const oldestUrl = thumbUrlCache.get(oldestKey);
        thumbUrlCache.delete(oldestKey);
        if (oldestUrl) {
            try {
                URL.revokeObjectURL(oldestUrl);
            } catch {
                // Ignore revoke errors
            }
        }
    }
}

export function registerThumbFileSource(key: string, file?: File): void {
    if (file) {
        fileSourceMap.set(key, file);
    }
}

export function getThumbFileSource(key: string): File | undefined {
    return fileSourceMap.get(key);
}

export function encodeThumbToBlobUrl(
    source: ImageBitmap | HTMLImageElement,
    srcWidth: number,
    srcHeight: number
): Promise<string | null> {
    if (srcWidth <= 0 || srcHeight <= 0) return Promise.resolve(null);

    const scale = Math.min(1, THUMB_MAX_WIDTH / srcWidth);
    const targetW = Math.max(1, Math.round(srcWidth * scale));
    const targetH = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return Promise.resolve(null);

    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    return new Promise<string | null>((resolve) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    resolve(null);
                    return;
                }
                resolve(URL.createObjectURL(blob));
            },
            'image/jpeg',
            THUMB_QUALITY
        );
    });
}

async function generateWithImageBitmap(
    sourceUrl: string,
    file?: File
): Promise<string | null> {
    if (typeof createImageBitmap !== 'function') return null;

    let blob: Blob | null = file ?? null;
    if (!blob) {
        const response = await fetch(sourceUrl);
        if (!response.ok) return null;
        blob = await response.blob();
    }

    let bitmap: ImageBitmap | null = null;
    try {
        bitmap = await createImageBitmap(blob, {
            imageOrientation: 'from-image',
            resizeWidth: THUMB_MAX_WIDTH,
            resizeQuality: 'medium',
        });
    } catch {
        try {
            bitmap = await createImageBitmap(blob);
        } catch {
            return null;
        }
    }

    try {
        return await encodeThumbToBlobUrl(bitmap, bitmap.width, bitmap.height);
    } finally {
        bitmap.close();
    }
}

function generateWithHtmlImage(sourceUrl: string): Promise<string | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = async () => {
            try {
                const url = await encodeThumbToBlobUrl(
                    img,
                    img.naturalWidth || img.width,
                    img.naturalHeight || img.height
                );
                resolve(url);
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = sourceUrl;
    });
}

async function createThumbnail(sourceUrl: string, file?: File): Promise<string | null> {
    try {
        const viaBitmap = await generateWithImageBitmap(sourceUrl, file);
        if (viaBitmap) return viaBitmap;
    } catch {
        // Fall through to HTMLImageElement decoder
    }
    return generateWithHtmlImage(sourceUrl);
}

function drainQueue(): void {
    while (activeWorkers < MAX_CONCURRENT_JOBS && taskQueue.length > 0) {
        const task = taskQueue.shift();
        if (!task) continue;

        const cached = thumbUrlCache.get(task.key);
        if (cached) {
            touchCacheEntry(task.key, cached);
            pendingTasks.delete(task.key);
            task.resolve(cached);
            continue;
        }
        if (failedKeys.has(task.key) || task.subscribers <= 0) {
            pendingTasks.delete(task.key);
            task.resolve(null);
            continue;
        }

        task.started = true;
        activeWorkers += 1;
        createThumbnail(task.sourceUrl, task.file ?? fileSourceMap.get(task.key))
            .then((thumbUrl) => {
                if (thumbUrl) {
                    setCachedThumbUrlInternal(task.key, thumbUrl);
                } else {
                    failedKeys.add(task.key);
                }
                pendingTasks.delete(task.key);
                task.resolve(thumbUrl);
            })
            .catch(() => {
                failedKeys.add(task.key);
                pendingTasks.delete(task.key);
                task.resolve(null);
            })
            .finally(() => {
                activeWorkers -= 1;
                drainQueue();
                scheduleNextPrewarm();
            });
    }
}

function cancelScheduledPrewarm(): void {
    if (prewarmIdleId !== null) {
        const cancelIdle = (window as unknown as { cancelIdleCallback?: CancelIdleFn })
            .cancelIdleCallback;
        cancelIdle?.(prewarmIdleId);
        prewarmIdleId = null;
    }
    if (prewarmTimerId !== null) {
        window.clearTimeout(prewarmTimerId);
        prewarmTimerId = null;
    }
}

function runNextPrewarmStep(): void {
    if (prewarmPaused || prewarmActive || activeWorkers > 0 || taskQueue.length > 0) {
        return;
    }

    while (prewarmQueue.length > 0) {
        const next = prewarmQueue.shift();
        if (!next) continue;
        if (
            thumbUrlCache.has(next.key) ||
            failedKeys.has(next.key) ||
            pendingTasks.has(next.key)
        ) {
            continue;
        }
        // Keep cache capped while prewarming so we don't thrash LRU
        if (thumbUrlCache.size >= MAX_CACHED_THUMBS) {
            prewarmQueue.length = 0;
            return;
        }

        prewarmActive = true;
        createThumbnail(next.sourceUrl, next.file ?? fileSourceMap.get(next.key))
            .then((thumbUrl) => {
                if (thumbUrl) {
                    if (!thumbUrlCache.has(next.key)) {
                        setCachedThumbUrlInternal(next.key, thumbUrl);
                    } else {
                        try {
                            URL.revokeObjectURL(thumbUrl);
                        } catch {
                            // Ignore revoke errors
                        }
                    }
                } else {
                    failedKeys.add(next.key);
                }
            })
            .catch(() => {
                failedKeys.add(next.key);
            })
            .finally(() => {
                prewarmActive = false;
                scheduleNextPrewarm();
            });
        return;
    }
}

function scheduleNextPrewarm(): void {
    if (
        prewarmPaused ||
        prewarmActive ||
        prewarmQueue.length === 0 ||
        prewarmIdleId !== null ||
        prewarmTimerId !== null
    ) {
        return;
    }
    if (activeWorkers > 0 || taskQueue.length > 0) {
        return;
    }

    const reqIdle = (window as unknown as { requestIdleCallback?: RequestIdleFn })
        .requestIdleCallback;
    if (typeof reqIdle === 'function') {
        prewarmIdleId = reqIdle(
            () => {
                prewarmIdleId = null;
                runNextPrewarmStep();
            },
            { timeout: 1500 }
        );
    } else {
        prewarmTimerId = window.setTimeout(() => {
            prewarmTimerId = null;
            runNextPrewarmStep();
        }, 120);
    }
}

/**
 * Enqueue images to be decoded into 360px cached thumbnails during browser idle time.
 * Respects active foreground requests (Overview/MediaCheck) and pause state (playback).
 */
export function startIdleThumbPrewarm(entries: PrewarmEntry[]): void {
    cancelScheduledPrewarm();
    prewarmQueue = entries
        .filter((e) => !thumbUrlCache.has(e.key) && !failedKeys.has(e.key))
        .slice(0, MAX_CACHED_THUMBS);
    for (const entry of entries) {
        registerThumbFileSource(entry.key, entry.file);
    }
    scheduleNextPrewarm();
}

export function setThumbPrewarmPaused(paused: boolean): void {
    prewarmPaused = paused;
    if (paused) {
        cancelScheduledPrewarm();
    } else {
        scheduleNextPrewarm();
    }
}

export function getCachedThumbUrl(cacheKey: string): string | null {
    const cached = thumbUrlCache.get(cacheKey);
    if (!cached) return null;
    touchCacheEntry(cacheKey, cached);
    return cached;
}

export function hasCachedThumb(cacheKey: string): boolean {
    return thumbUrlCache.has(cacheKey);
}

/**
 * Allow MediaCheck (or other decoders) to populate the thumbnail cache without re-decoding.
 */
export async function cacheThumbFromBitmap(
    cacheKey: string,
    source: ImageBitmap | HTMLImageElement,
    width: number,
    height: number
): Promise<void> {
    if (thumbUrlCache.has(cacheKey) || failedKeys.has(cacheKey)) return;
    if (thumbUrlCache.size >= MAX_CACHED_THUMBS) return;
    const url = await encodeThumbToBlobUrl(source, width, height);
    if (url && !thumbUrlCache.has(cacheKey)) {
        setCachedThumbUrlInternal(cacheKey, url);
    } else if (url) {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // Ignore revoke errors
        }
    }
}

export function requestThumbUrl(
    cacheKey: string,
    sourceUrl: string
): { promise: Promise<string | null>; cancel: () => void } {
    const cached = thumbUrlCache.get(cacheKey);
    if (cached) {
        touchCacheEntry(cacheKey, cached);
        return { promise: Promise.resolve(cached), cancel: () => {} };
    }
    if (failedKeys.has(cacheKey)) {
        return { promise: Promise.resolve(null), cancel: () => {} };
    }

    let task = pendingTasks.get(cacheKey);
    if (task) {
        task.subscribers += 1;
        // Move newly requested still-queued item to the front so visible cards load first
        if (!task.started) {
            const idx = taskQueue.indexOf(task);
            if (idx > 0) {
                taskQueue.splice(idx, 1);
                taskQueue.unshift(task);
            }
        }
    } else {
        let resolveFn!: (url: string | null) => void;
        const promise = new Promise<string | null>((resolve) => {
            resolveFn = resolve;
        });
        task = {
            key: cacheKey,
            sourceUrl,
            file: fileSourceMap.get(cacheKey),
            subscribers: 1,
            promise,
            resolve: resolveFn,
            started: false,
        };
        pendingTasks.set(cacheKey, task);
        taskQueue.unshift(task);
        cancelScheduledPrewarm();
        drainQueue();
    }

    let released = false;
    const cancel = () => {
        if (released || !task) return;
        released = true;
        task.subscribers -= 1;
    };

    return { promise: task.promise, cancel };
}

export function clearThumbCache(): void {
    cancelScheduledPrewarm();
    prewarmQueue = [];
    taskQueue.length = 0;
    pendingTasks.forEach((task) => task.resolve(null));
    pendingTasks.clear();
    failedKeys.clear();
    fileSourceMap.clear();
    thumbUrlCache.forEach((url) => {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // Ignore revoke errors
        }
    });
    thumbUrlCache.clear();
}
