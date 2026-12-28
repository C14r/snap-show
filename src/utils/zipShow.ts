import { Zip, ZipDeflate, ZipPassThrough, strToU8, unzipSync } from 'fflate';
import {
    AUDIO_EXTS,
    AudioTrack,
    FOLDER_CONFIG_FILENAME,
    IMAGE_EXTS,
    MediaRotation,
    PlayerSettings,
    ThemeGroup,
    VIDEO_EXTS,
    ZipProgress,
} from '@/types/player';
import {
    ParsedEntryFile,
    ParsedMediaLibrary,
    extractThemeOverrides,
    getExtension,
    parseEntryFiles,
} from '@/utils/mediaLoader';
import { buildFolderConfigJson } from '@/utils/storage';
import { Lang, isSelectedFilesLabel } from '@/i18n';

const MIME_BY_EXT: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
    avif: 'image/avif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    json: 'application/json',
};

function yieldToUi(): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function normalizeSlashPath(path: string): string {
    return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
}

function isIgnoredZipPath(rawPath: string): boolean {
    if (!rawPath || rawPath.endsWith('/')) return true;
    const normalized = normalizeSlashPath(rawPath);
    const parts = normalized.split('/').filter(Boolean);
    if (parts.length === 0) return true;
    if (parts.some((p) => p === '__MACOSX')) return true;
    const filename = parts[parts.length - 1];
    if (!filename || filename.startsWith('.') || filename.toLowerCase() === 'thumbs.db') {
        return true;
    }
    return false;
}

function isSupportedZipEntry(rawPath: string): boolean {
    if (isIgnoredZipPath(rawPath)) return false;
    const normalized = normalizeSlashPath(rawPath);
    const filename = normalized.split('/').pop() || '';
    const ext = getExtension(filename);
    if (filename.toLowerCase() === FOLDER_CONFIG_FILENAME) return true;
    return IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext) || AUDIO_EXTS.has(ext);
}

function sanitizeZipSegment(name: string, fallback = 'SnapShow'): string {
    const cleaned = name
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/^\.+|\.+$/g, '')
        .trim();
    return cleaned || fallback;
}

export function getZipDownloadFilename(rootFolderName: string): string {
    const base =
        rootFolderName && !isSelectedFilesLabel(rootFolderName)
            ? sanitizeZipSegment(rootFolderName, 'SnapShow')
            : 'SnapShow';
    return base.toLowerCase().endsWith('.zip') ? base : `${base}.zip`;
}

function ensureUniqueZipPath(path: string, used: Set<string>): string {
    if (!used.has(path)) {
        used.add(path);
        return path;
    }
    const slashIdx = path.lastIndexOf('/');
    const dir = slashIdx >= 0 ? path.slice(0, slashIdx + 1) : '';
    const fileName = slashIdx >= 0 ? path.slice(slashIdx + 1) : path;
    const dotIdx = fileName.lastIndexOf('.');
    const stem = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
    const ext = dotIdx > 0 ? fileName.slice(dotIdx) : '';

    let counter = 2;
    let candidate = `${dir}${stem}_${counter}${ext}`;
    while (used.has(candidate)) {
        counter += 1;
        candidate = `${dir}${stem}_${counter}${ext}`;
    }
    used.add(candidate);
    return candidate;
}

export async function readZipToLibrary(
    zipFile: File,
    stripPrefix: boolean,
    onProgress?: (progress: ZipProgress) => void,
    lang: Lang = 'en'
): Promise<ParsedMediaLibrary> {
    onProgress?.({ mode: 'import', done: 0, total: 1 });
    await yieldToUi();

    const buffer = await zipFile.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // Quick PK magic-number validation for friendlier errors
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error('INVALID_ZIP');
    }

    let extracted: Record<string, Uint8Array<ArrayBuffer>>;
    try {
        extracted = unzipSync(bytes, {
            filter: (info) => isSupportedZipEntry(info.name),
        });
    } catch {
        throw new Error('INVALID_ZIP');
    }

    const entryPaths = Object.keys(extracted);
    const total = entryPaths.length;
    const parsedEntries: ParsedEntryFile[] = [];

    for (let i = 0; i < total; i += 1) {
        const rawPath = entryPaths[i];
        const normalized = normalizeSlashPath(rawPath);
        const filename = normalized.split('/').pop() || normalized;
        const ext = getExtension(filename);
        const mime = MIME_BY_EXT[ext] || '';
        const fileData = extracted[rawPath];
        parsedEntries.push({
            file: new File([fileData], filename, { type: mime }),
            relativePath: normalized,
        });
        // Release reference promptly to reduce peak memory
        delete extracted[rawPath];

        if ((i + 1) % 8 === 0 || i + 1 === total) {
            onProgress?.({ mode: 'import', done: i + 1, total });
            await yieldToUi();
        }
    }

    return parseEntryFiles(parsedEntries, stripPrefix, lang);
}

export interface BuildShowZipParams {
    rootFolderName: string;
    themes: ThemeGroup[];
    audioFiles: AudioTrack[];
    settings: PlayerSettings;
    hiddenMediaKeys: string[];
    favoriteMediaKeys: string[];
    mediaRotations: Record<string, MediaRotation>;
    chapterMediaOrders: Record<string, string[]>;
    onProgress?: (progress: ZipProgress) => void;
}

export interface BuildShowZipResult {
    blob: Blob;
    filename: string;
    fileCount: number;
}

async function pushFileToZipPassThrough(
    zip: Zip,
    zipPath: string,
    file: File
): Promise<void> {
    const entry = new ZipPassThrough(zipPath);
    if (file.lastModified) {
        entry.mtime = new Date(file.lastModified);
    }
    zip.add(entry);

    if (typeof file.stream === 'function') {
        const reader = file.stream().getReader();
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value && value.byteLength > 0) {
                entry.push(value, false);
            }
        }
        entry.push(new Uint8Array(0), true);
        return;
    }

    const buf = await file.arrayBuffer();
    entry.push(new Uint8Array(buf), true);
}

export async function buildShowZipBlob({
    rootFolderName,
    themes,
    audioFiles,
    settings,
    hiddenMediaKeys,
    favoriteMediaKeys,
    mediaRotations,
    chapterMediaOrders,
    onProgress,
}: BuildShowZipParams): Promise<BuildShowZipResult> {
    const exportRoot = sanitizeZipSegment(
        rootFolderName && !isSelectedFilesLabel(rootFolderName) ? rootFolderName : 'SnapShow',
        'SnapShow'
    );

    const mediaJobs: {
        key: string;
        type: 'image' | 'video';
        file: File;
        zipPath: string;
    }[] = [];
    const audioJobs: {
        file: File;
        zipPath: string;
    }[] = [];

    const usedPaths = new Set<string>();
    const keyMap = new Map<string, string>();
    const rootPrefix = `${exportRoot}/`;

    // Pack ALL chapter media (including disabled chapters & hidden media)
    for (const theme of themes) {
        for (const item of theme.items) {
            if (!item.file) continue;
            let candidatePath: string;
            if (item.relativePath) {
                const norm = normalizeSlashPath(item.relativePath);
                candidatePath = norm.startsWith(rootPrefix) ? norm : `${exportRoot}/${norm}`;
            } else if (theme.id === '__Allgemein__') {
                candidatePath = `${exportRoot}/${item.name}`;
            } else {
                candidatePath = `${exportRoot}/${sanitizeZipSegment(theme.rawName, 'Chapter')}/${item.name}`;
            }
            const zipPath = ensureUniqueZipPath(candidatePath, usedPaths);
            mediaJobs.push({ key: item.key, type: item.type, file: item.file, zipPath });
            keyMap.set(item.key, `${item.type === 'video' ? 'v' : 'i'}:${zipPath}`);
        }
    }

    // Pack ALL audio tracks preserving original subfolder (or musik/)
    for (const track of audioFiles) {
        if (!track.file) continue;
        let candidatePath: string;
        if (track.relativePath) {
            const norm = normalizeSlashPath(track.relativePath);
            candidatePath = norm.startsWith(rootPrefix) ? norm : `${exportRoot}/${norm}`;
        } else {
            candidatePath = `${exportRoot}/musik/${track.file.name}`;
        }
        const zipPath = ensureUniqueZipPath(candidatePath, usedPaths);
        audioJobs.push({ file: track.file, zipPath });
    }

    const total = mediaJobs.length + audioJobs.length + 1; // +1 for snapshow.json
    let done = 0;
    onProgress?.({ mode: 'export', done: 0, total });

    // Remap media keys so hidden/favorite/rotation/manual-order stay 100% intact on re-import
    const remapKey = (key: string) => keyMap.get(key) ?? key;
    const mappedHidden = hiddenMediaKeys.map(remapKey);
    const mappedFavorites = favoriteMediaKeys.map(remapKey);
    const mappedRotations: Record<string, MediaRotation> = {};
    for (const [k, v] of Object.entries(mediaRotations)) {
        mappedRotations[remapKey(k)] = v;
    }
    const mappedOrders: Record<string, string[]> = {};
    for (const [chapter, keys] of Object.entries(chapterMediaOrders)) {
        mappedOrders[chapter] = keys.map(remapKey);
    }

    const overrides = themes.length > 0 ? extractThemeOverrides(themes) : undefined;
    const configJson = buildFolderConfigJson(
        { ...settings },
        overrides,
        exportRoot,
        mappedHidden.length > 0 ? mappedHidden : undefined,
        Object.keys(mappedRotations).length > 0 ? mappedRotations : undefined,
        mappedFavorites.length > 0 ? mappedFavorites : undefined,
        Object.keys(mappedOrders).length > 0 ? mappedOrders : undefined
    );

    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let streamError: Error | null = null;
    const zip = new Zip((err, data) => {
        if (err) {
            streamError = err;
            return;
        }
        if (data && data.byteLength > 0) {
            chunks.push(data);
        }
    });

    // 1. Write snapshow.json (compactly deflated)
    const configEntry = new ZipDeflate(`${exportRoot}/${FOLDER_CONFIG_FILENAME}`, { level: 6 });
    configEntry.mtime = new Date();
    zip.add(configEntry);
    configEntry.push(strToU8(configJson), true);
    if (streamError) throw streamError;
    done += 1;
    onProgress?.({ mode: 'export', done, total });

    // 2. Write all media files losslessly (store mode, level 0)
    for (const job of mediaJobs) {
        await pushFileToZipPassThrough(zip, job.zipPath, job.file);
        if (streamError) throw streamError;
        done += 1;
        onProgress?.({ mode: 'export', done, total });
        if (done % 4 === 0 || done === total) {
            await yieldToUi();
        }
    }

    // 3. Write all audio files losslessly (store mode, level 0)
    for (const job of audioJobs) {
        await pushFileToZipPassThrough(zip, job.zipPath, job.file);
        if (streamError) throw streamError;
        done += 1;
        onProgress?.({ mode: 'export', done, total });
        if (done % 4 === 0 || done === total) {
            await yieldToUi();
        }
    }

    zip.end();
    if (streamError) throw streamError;

    const blob = new Blob(chunks, { type: 'application/zip' });
    return {
        blob,
        filename: getZipDownloadFilename(exportRoot),
        fileCount: mediaJobs.length + audioJobs.length,
    };
}
