import { Zip, ZipDeflate, ZipPassThrough, strToU8, unzipSync } from 'fflate';
import {
    ALT_NOTES_FILENAMES,
    AUDIO_EXTS,
    AudioTrack,
    FOLDER_CONFIG_FILENAME,
    IMAGE_EXTS,
    MediaRotation,
    NOTES_FILENAME,
    PlayerSettings,
    ThemeGroup,
    VIDEO_EXTS,
    ZipProgress,
} from '@/types/player';
import {
    getExtension,
    getMimeTypeByFilename,
    isIgnoredSystemFile,
    normalizeSlashPath,
    yieldToMainThread,
} from '@/utils/fileUtils';
import {
    ParsedEntryFile,
    ParsedMediaLibrary,
    extractThemeOverrides,
    parseEntryFiles,
} from '@/utils/mediaLoader';
import { serializeNotesMarkdown } from '@/utils/notesMarkdown';
import { buildFolderConfigJson } from '@/utils/storage';
import { Lang, isSelectedFilesLabel } from '@/i18n';

function isSupportedZipEntry(rawPath: string): boolean {
    if (!rawPath || rawPath.endsWith('/')) return false;
    const normalized = normalizeSlashPath(rawPath);
    const parts = normalized.split('/').filter(Boolean);
    if (parts.length === 0) return false;
    const filename = parts[parts.length - 1];
    if (isIgnoredSystemFile(filename, parts)) return false;
    if (filename.toLowerCase() === FOLDER_CONFIG_FILENAME) return true;
    if (ALT_NOTES_FILENAMES.has(filename.toLowerCase())) return true;
    const ext = getExtension(filename);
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

function resolveZipCandidatePath(
    relativePath: string | undefined,
    exportRoot: string,
    rootPrefix: string,
    fallbackPath: string
): string {
    if (!relativePath) return fallbackPath;
    const norm = normalizeSlashPath(relativePath);
    return norm.startsWith(rootPrefix) ? norm : `${exportRoot}/${norm}`;
}

export async function readZipToLibrary(
    zipFile: File,
    stripPrefix: boolean,
    onProgress?: (progress: ZipProgress) => void,
    lang: Lang = 'en'
): Promise<ParsedMediaLibrary> {
    onProgress?.({ mode: 'import', done: 0, total: 1 });
    await yieldToMainThread();

    const buffer = await zipFile.arrayBuffer();
    const bytes = new Uint8Array(buffer);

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
        const mime = getMimeTypeByFilename(filename);
        const fileData = extracted[rawPath];
        parsedEntries.push({
            file: new File([fileData], filename, { type: mime }),
            relativePath: normalized,
        });
        delete extracted[rawPath];

        if ((i + 1) % 8 === 0 || i + 1 === total) {
            onProgress?.({ mode: 'import', done: i + 1, total });
            await yieldToMainThread();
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
    presenterNotes?: Record<string, string>;
    mediaCaptions?: Record<string, string>;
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
    presenterNotes,
    mediaCaptions,
    onProgress,
}: BuildShowZipParams): Promise<BuildShowZipResult> {
    const exportRoot = sanitizeZipSegment(
        rootFolderName && !isSelectedFilesLabel(rootFolderName) ? rootFolderName : 'SnapShow',
        'SnapShow'
    );

    const exportJobs: { file: File; zipPath: string }[] = [];
    const usedPaths = new Set<string>();
    const keyMap = new Map<string, string>();
    const rootPrefix = `${exportRoot}/`;

    for (const theme of themes) {
        for (const item of theme.items) {
            if (!item.file) continue;
            const fallbackPath =
                theme.id === '__Allgemein__'
                    ? `${exportRoot}/${item.name}`
                    : `${exportRoot}/${sanitizeZipSegment(theme.rawName, 'Chapter')}/${item.name}`;
            const candidatePath = resolveZipCandidatePath(
                item.relativePath,
                exportRoot,
                rootPrefix,
                fallbackPath
            );
            const zipPath = ensureUniqueZipPath(candidatePath, usedPaths);
            exportJobs.push({ file: item.file, zipPath });
            keyMap.set(item.key, `${item.type === 'video' ? 'v' : 'i'}:${zipPath}`);
        }
    }

    for (const track of audioFiles) {
        if (!track.file) continue;
        const fallbackAudioPath = track.themeId
            ? `${exportRoot}/${sanitizeZipSegment(track.themeId, 'Chapter')}/musik/${track.file.name}`
            : `${exportRoot}/musik/${track.file.name}`;
        const candidatePath = resolveZipCandidatePath(
            track.relativePath,
            exportRoot,
            rootPrefix,
            fallbackAudioPath
        );
        const zipPath = ensureUniqueZipPath(candidatePath, usedPaths);
        exportJobs.push({ file: track.file, zipPath });
    }

    const total = exportJobs.length + 1;
    let done = 0;
    onProgress?.({ mode: 'export', done: 0, total });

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
    const mappedCaptions: Record<string, string> = {};
    if (mediaCaptions) {
        for (const [k, v] of Object.entries(mediaCaptions)) {
            const trimmed = v.trim();
            if (trimmed.length > 0) {
                mappedCaptions[remapKey(k)] = trimmed;
            }
        }
    }
    const overrides = themes.length > 0 ? extractThemeOverrides(themes) : undefined;
    const configJson = buildFolderConfigJson(
        { ...settings },
        overrides,
        exportRoot,
        mappedHidden.length > 0 ? mappedHidden : undefined,
        Object.keys(mappedRotations).length > 0 ? mappedRotations : undefined,
        mappedFavorites.length > 0 ? mappedFavorites : undefined,
        Object.keys(mappedOrders).length > 0 ? mappedOrders : undefined,
        undefined,
        Object.keys(mappedCaptions).length > 0 ? mappedCaptions : undefined
    );

    const notesMarkdown = serializeNotesMarkdown({
        title: settings.introTitle || exportRoot,
        themes,
        notes: presenterNotes ?? {},
    });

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

    const configEntry = new ZipDeflate(`${exportRoot}/${FOLDER_CONFIG_FILENAME}`, { level: 6 });
    configEntry.mtime = new Date();
    zip.add(configEntry);
    configEntry.push(strToU8(configJson), true);
    if (streamError) throw streamError;

    if (notesMarkdown.trim().length > 0) {
        const notesEntry = new ZipDeflate(`${exportRoot}/${NOTES_FILENAME}`, { level: 6 });
        notesEntry.mtime = new Date();
        zip.add(notesEntry);
        notesEntry.push(strToU8(notesMarkdown), true);
        if (streamError) throw streamError;
    }

    done += 1;
    onProgress?.({ mode: 'export', done, total });

    for (const job of exportJobs) {
        await pushFileToZipPassThrough(zip, job.zipPath, job.file);
        if (streamError) throw streamError;
        done += 1;
        onProgress?.({ mode: 'export', done, total });
        if (done % 4 === 0 || done === total) {
            await yieldToMainThread();
        }
    }

    zip.end();
    if (streamError) throw streamError;

    const blob = new Blob(chunks, { type: 'application/zip' });
    return {
        blob,
        filename: getZipDownloadFilename(exportRoot),
        fileCount: exportJobs.length,
    };
}
