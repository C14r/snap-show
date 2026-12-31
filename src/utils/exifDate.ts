import { GeoCoords } from '@/types/player';

const EXIF_HEADER_SLICE_BYTES = 65536;

export interface ExifInfo {
    dateStr?: string;
    timestampMs?: number;
    coords?: GeoCoords;
}

function readAscii(view: DataView, offset: number, length: number): string {
    let out = '';
    const end = Math.min(offset + length, view.byteLength);
    for (let i = offset; i < end; i++) {
        const code = view.getUint8(i);
        if (code === 0) break;
        out += String.fromCharCode(code);
    }
    return out;
}

function parseExifDateString(raw: string): ExifInfo | null {
    // Standard EXIF format: "YYYY:MM:DD HH:MM:SS" (time optional)
    const match = /^(\d{4}):(\d{2}):(\d{2})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/.exec(raw.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = match[4] ? Number(match[4]) : 0;
    const minute = match[5] ? Number(match[5]) : 0;
    const second = match[6] ? Number(match[6]) : 0;
    if (
        year < 1970 ||
        year > 2100 ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31 ||
        hour > 23 ||
        minute > 59 ||
        second > 59
    ) {
        return null;
    }
    const timestampMs = new Date(year, month - 1, day, hour, minute, second).getTime();
    if (!Number.isFinite(timestampMs)) return null;
    return {
        dateStr: `${match[3]}.${match[2]}.${match[1]}`,
        timestampMs,
    };
}

function findTagString(
    view: DataView,
    tiffStart: number,
    ifdOffset: number,
    littleEndian: boolean,
    targetTag: number,
    minLength = 1
): string | null {
    const absIfd = tiffStart + ifdOffset;
    if (absIfd + 2 > view.byteLength) return null;

    const entryCount = view.getUint16(absIfd, littleEndian);
    for (let i = 0; i < entryCount; i++) {
        const entryOffset = absIfd + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) return null;

        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag !== targetTag) continue;

        const type = view.getUint16(entryOffset + 2, littleEndian);
        const count = view.getUint32(entryOffset + 4, littleEndian);
        // ASCII string type = 2
        if (type !== 2 || count < minLength) return null;

        const valueOffset =
            count <= 4 ? entryOffset + 8 : tiffStart + view.getUint32(entryOffset + 8, littleEndian);
        if (valueOffset + count > view.byteLength) return null;

        return readAscii(view, valueOffset, count);
    }
    return null;
}

function findTagUint32(
    view: DataView,
    tiffStart: number,
    ifdOffset: number,
    littleEndian: boolean,
    targetTag: number
): number | null {
    const absIfd = tiffStart + ifdOffset;
    if (absIfd + 2 > view.byteLength) return null;

    const entryCount = view.getUint16(absIfd, littleEndian);
    for (let i = 0; i < entryCount; i++) {
        const entryOffset = absIfd + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) return null;

        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag !== targetTag) continue;

        return view.getUint32(entryOffset + 8, littleEndian);
    }
    return null;
}

function findTagRationalTriplet(
    view: DataView,
    tiffStart: number,
    ifdOffset: number,
    littleEndian: boolean,
    targetTag: number
): [number, number, number] | null {
    const absIfd = tiffStart + ifdOffset;
    if (absIfd + 2 > view.byteLength) return null;

    const entryCount = view.getUint16(absIfd, littleEndian);
    for (let i = 0; i < entryCount; i++) {
        const entryOffset = absIfd + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) return null;

        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag !== targetTag) continue;

        const type = view.getUint16(entryOffset + 2, littleEndian);
        const count = view.getUint32(entryOffset + 4, littleEndian);
        // RATIONAL (unsigned) = 5, SRATIONAL (signed) = 10
        if ((type !== 5 && type !== 10) || count < 3) return null;

        const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
        if (valueOffset + 24 > view.byteLength) return null;

        const out: [number, number, number] = [0, 0, 0];
        for (let j = 0; j < 3; j++) {
            const pos = valueOffset + j * 8;
            const num =
                type === 10
                    ? view.getInt32(pos, littleEndian)
                    : view.getUint32(pos, littleEndian);
            const den =
                type === 10
                    ? view.getInt32(pos + 4, littleEndian)
                    : view.getUint32(pos + 4, littleEndian);
            if (den === 0) return null;
            out[j] = num / den;
        }
        return out;
    }
    return null;
}

function parseGpsCoordsFromIfd(
    view: DataView,
    tiffStart: number,
    gpsIfdOffset: number,
    littleEndian: boolean
): GeoCoords | undefined {
    const latDms = findTagRationalTriplet(view, tiffStart, gpsIfdOffset, littleEndian, 0x0002);
    const lonDms = findTagRationalTriplet(view, tiffStart, gpsIfdOffset, littleEndian, 0x0004);
    if (!latDms || !lonDms) return undefined;

    const latRef = (
        findTagString(view, tiffStart, gpsIfdOffset, littleEndian, 0x0001, 1) || ''
    )
        .trim()
        .toUpperCase();
    const lonRef = (
        findTagString(view, tiffStart, gpsIfdOffset, littleEndian, 0x0003, 1) || ''
    )
        .trim()
        .toUpperCase();

    let lat = latDms[0] + latDms[1] / 60 + latDms[2] / 3600;
    let lon = lonDms[0] + lonDms[1] / 60 + lonDms[2] / 3600;

    if (latRef === 'S') lat = -lat;
    if (lonRef === 'W') lon = -lon;

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180 ||
        (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001)
    ) {
        return undefined;
    }

    return { lat, lon };
}

function parseExifInfoFromBuffer(buffer: ArrayBuffer): ExifInfo | null {
    const view = new DataView(buffer);
    if (view.byteLength < 12) return null;

    // Must start with JPEG SOI marker 0xFFD8
    if (view.getUint16(0, false) !== 0xffd8) return null;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;

        // Stop at Start of Scan
        if (marker === 0xffda || marker === 0xffd9) break;
        if ((marker & 0xff00) !== 0xff00) break;

        const segmentLength = view.getUint16(offset, false);
        if (segmentLength < 2) break;

        // APP1 segment with EXIF payload
        if (marker === 0xffe1 && offset + 8 < view.byteLength) {
            const exifHeader = readAscii(view, offset + 2, 6);
            if (exifHeader === 'Exif') {
                const tiffStart = offset + 8;
                if (tiffStart + 8 > view.byteLength) return null;

                const byteOrder = view.getUint16(tiffStart, false);
                const littleEndian = byteOrder === 0x4949; // "II"
                if (!littleEndian && byteOrder !== 0x4d4d) return null; // "MM"

                if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) return null;
                const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);

                let dateInfo: ExifInfo | null = null;

                // Prefer ExifIFD (0x8769) -> DateTimeOriginal (0x9003)
                const exifIfdOffset = findTagUint32(view, tiffStart, firstIfdOffset, littleEndian, 0x8769);
                if (exifIfdOffset !== null) {
                    const origDate = findTagString(
                        view,
                        tiffStart,
                        exifIfdOffset,
                        littleEndian,
                        0x9003,
                        10
                    );
                    if (origDate) {
                        dateInfo = parseExifDateString(origDate);
                    }
                    if (!dateInfo) {
                        const digitized = findTagString(
                            view,
                            tiffStart,
                            exifIfdOffset,
                            littleEndian,
                            0x9004,
                            10
                        );
                        if (digitized) {
                            dateInfo = parseExifDateString(digitized);
                        }
                    }
                }

                // Fallback to IFD0 DateTime (0x0132)
                if (!dateInfo) {
                    const modified = findTagString(
                        view,
                        tiffStart,
                        firstIfdOffset,
                        littleEndian,
                        0x0132,
                        10
                    );
                    if (modified) {
                        dateInfo = parseExifDateString(modified);
                    }
                }

                // Read GPS IFD (0x8825) coordinates if present
                const gpsIfdOffset = findTagUint32(
                    view,
                    tiffStart,
                    firstIfdOffset,
                    littleEndian,
                    0x8825
                );
                const coords =
                    gpsIfdOffset !== null
                        ? parseGpsCoordsFromIfd(view, tiffStart, gpsIfdOffset, littleEndian)
                        : undefined;

                if (!dateInfo && !coords) return null;
                return {
                    ...(dateInfo ?? {}),
                    ...(coords ? { coords } : {}),
                };
            }
        }

        offset += segmentLength;
    }

    return null;
}

export async function readExifInfoFromFile(file: File): Promise<ExifInfo | null> {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.jpg') && !lower.endsWith('.jpeg')) {
        return null;
    }
    try {
        const slice = file.slice(0, EXIF_HEADER_SLICE_BYTES);
        const buffer = await slice.arrayBuffer();
        return parseExifInfoFromBuffer(buffer);
    } catch {
        return null;
    }
}

export async function readExifDateFromFile(file: File): Promise<string | null> {
    const info = await readExifInfoFromFile(file);
    return info?.dateStr ?? null;
}
