export const DHASH_W = 9;
export const DHASH_H = 8;
export const BLUR_MAX_EDGE = 256;
const MIN_BLUR_DIMENSION = 200;
const MIN_FRAME_STDDEV = 10;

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

export function hashHammingDistance(
    aHi: number,
    aLo: number,
    bHi: number,
    bLo: number
): number {
    return popcount32((aHi ^ bHi) >>> 0) + popcount32((aLo ^ bLo) >>> 0);
}

export interface DecodedImageSource {
    source: ImageBitmap | HTMLImageElement;
    width: number;
    height: number;
    dispose: () => void;
}

export async function decodeImageSource(
    url: string,
    file?: File
): Promise<DecodedImageSource | null> {
    if (typeof createImageBitmap === 'function') {
        try {
            let blob: Blob | null = file ?? null;
            if (!blob) {
                const response = await fetch(url);
                if (response.ok) {
                    blob = await response.blob();
                }
            }
            if (blob) {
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

export function computeDHash(
    source: ImageBitmap | HTMLImageElement,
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

export function computeSharpness(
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
                gray[idx - w] + gray[idx + w] + gray[idx - 1] + gray[idx + 1] - 4 * center;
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
