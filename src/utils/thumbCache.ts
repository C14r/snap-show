const THUMB_MAX_WIDTH = 360;
const THUMB_QUALITY = 0.72;
const MAX_CONCURRENT_JOBS = 3;

const thumbUrlCache = new Map<string, string>();
const failedKeys = new Set<string>();

interface QueuedTask {
    key: string;
    sourceUrl: string;
    subscribers: number;
    promise: Promise<string | null>;
    resolve: (thumbUrl: string | null) => void;
    started: boolean;
}

const pendingTasks = new Map<string, QueuedTask>();
const taskQueue: QueuedTask[] = [];
let activeWorkers = 0;

async function encodeCanvasToBlobUrl(
    source: ImageBitmap | HTMLImageElement,
    srcWidth: number,
    srcHeight: number
): Promise<string | null> {
    if (srcWidth <= 0 || srcHeight <= 0) return null;

    const scale = Math.min(1, THUMB_MAX_WIDTH / srcWidth);
    const targetW = Math.max(1, Math.round(srcWidth * scale));
    const targetH = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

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

async function generateWithImageBitmap(sourceUrl: string): Promise<string | null> {
    if (typeof createImageBitmap !== 'function') return null;

    const response = await fetch(sourceUrl);
    if (!response.ok) return null;
    const blob = await response.blob();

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
        return await encodeCanvasToBlobUrl(bitmap, bitmap.width, bitmap.height);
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
                const url = await encodeCanvasToBlobUrl(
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

async function createThumbnail(sourceUrl: string): Promise<string | null> {
    try {
        const viaBitmap = await generateWithImageBitmap(sourceUrl);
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

        if (thumbUrlCache.has(task.key)) {
            pendingTasks.delete(task.key);
            task.resolve(thumbUrlCache.get(task.key) ?? null);
            continue;
        }
        if (failedKeys.has(task.key) || task.subscribers <= 0) {
            pendingTasks.delete(task.key);
            task.resolve(null);
            continue;
        }

        task.started = true;
        activeWorkers += 1;
        createThumbnail(task.sourceUrl)
            .then((thumbUrl) => {
                if (thumbUrl) {
                    thumbUrlCache.set(task.key, thumbUrl);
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
            });
    }
}

export function getCachedThumbUrl(cacheKey: string): string | null {
    return thumbUrlCache.get(cacheKey) ?? null;
}

export function requestThumbUrl(
    cacheKey: string,
    sourceUrl: string
): { promise: Promise<string | null>; cancel: () => void } {
    const cached = thumbUrlCache.get(cacheKey);
    if (cached) {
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
            subscribers: 1,
            promise,
            resolve: resolveFn,
            started: false,
        };
        pendingTasks.set(cacheKey, task);
        taskQueue.unshift(task);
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
    taskQueue.length = 0;
    pendingTasks.forEach((task) => task.resolve(null));
    pendingTasks.clear();
    failedKeys.clear();
    thumbUrlCache.forEach((url) => {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // Ignore revoke errors
        }
    });
    thumbUrlCache.clear();
}
