import {
    AUDIO_EXTS,
    AUDIO_FOLDER_NAMES,
    AudioTrack,
    FOLDER_CONFIG_FILENAME,
    IMAGE_EXTS,
    PlayerSettings,
    SequenceSlide,
    ThemeGroup,
    ThemePresetOverride,
    VIDEO_EXTS,
} from '../types/player';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export function getExtension(filename: string): string {
    const idx = filename.lastIndexOf('.');
    return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function stripExtension(filename: string): string {
    const idx = filename.lastIndexOf('.');
    return idx > 0 ? filename.slice(0, idx) : filename;
}

export function formatSeconds(val: number): string {
    return `${Number(val).toFixed(1).replace('.', ',')} s`;
}

export function cleanFolderTitle(name: string, stripPrefix: boolean): string {
    let result = name.trim();
    if (stripPrefix) {
        result = result.replace(/^\d+[\s._-]+/, '');
    }
    result = result.replace(/[_]+/g, ' ').trim();
    return result || name;
}

export function cleanFilenameTitle(filename: string, stripPrefix: boolean): string {
    let result = stripExtension(filename).trim();
    if (stripPrefix) {
        result = result.replace(/^\d+[\s._-]+/, '');
    }
    result = result.replace(/[_]+/g, ' ').trim();
    return result || stripExtension(filename);
}

export function formatMediaCount(photoCount: number, videoCount: number): string {
    const parts: string[] = [];
    if (photoCount > 0) parts.push(`${photoCount} ${photoCount === 1 ? 'Foto' : 'Fotos'}`);
    if (videoCount > 0) parts.push(`${videoCount} ${videoCount === 1 ? 'Video' : 'Videos'}`);
    return parts.length > 0 ? parts.join(' · ') : '0 Dateien';
}

export interface ParsedEntryFile {
    file: File;
    relativePath: string;
}

export interface ParsedMediaLibrary {
    rootFolderName: string;
    themes: ThemeGroup[];
    audioFiles: AudioTrack[];
    blobUrls: string[];
    configFile?: File;
}

export function parseEntryFiles(
    entries: ParsedEntryFile[],
    stripPrefix: boolean
): ParsedMediaLibrary {
    const themeMap = new Map<string, ThemeGroup>();
    const audioFiles: AudioTrack[] = [];
    const blobUrls: string[] = [];
    let configFile: File | undefined;
    let rootFolderName = 'Ausgewählte Dateien';

    const allHaveSlash =
        entries.length > 0 &&
        entries.every((e) => e.relativePath.includes('/'));

    let hasCommonRoot = false;
    if (allHaveSlash) {
        const firstParts = entries[0].relativePath.split('/').filter(Boolean);
        if (firstParts.length > 1) {
            const candidate = firstParts[0];
            hasCommonRoot = entries.every(
                (e) => e.relativePath.split('/').filter(Boolean)[0] === candidate
            );
            if (hasCommonRoot) {
                rootFolderName = candidate;
            }
        }
    }

    for (const { file, relativePath } of entries) {
        const ext = getExtension(file.name);
        const parts = relativePath.split('/').filter(Boolean);

        // Determine first-level subfolder relative to the root folder (or directly dropped sibling folders)
        let subFolder: string | null = null;
        if (hasCommonRoot && parts.length > 2) {
            subFolder = parts[1];
        } else if (!hasCommonRoot && parts.length > 1) {
            subFolder = parts[0];
        }

        // Ignore hidden system files like .DS_Store, Thumbs.db, and macOS ZIP metadata
        if (
            file.name.startsWith('.') ||
            file.name.toLowerCase() === 'thumbs.db' ||
            parts.some((p) => p === '__MACOSX')
        ) {
            continue;
        }

        // Detect optional snapshow.json configuration at the root of the chosen folder
        if (!subFolder && file.name.toLowerCase() === FOLDER_CONFIG_FILENAME) {
            configFile = file;
            continue;
        }

        if (AUDIO_EXTS.has(ext)) {
            if (!subFolder || AUDIO_FOLDER_NAMES.has(subFolder.toLowerCase())) {
                const url = URL.createObjectURL(file);
                blobUrls.push(url);
                audioFiles.push({
                    name: stripExtension(file.name),
                    url,
                    file,
                    relativePath,
                });
            }
            continue;
        }

        const isImage = IMAGE_EXTS.has(ext);
        const isVideo = VIDEO_EXTS.has(ext);
        if (isImage || isVideo) {
            const groupKey = subFolder ?? '__Allgemein__';
            const rawName = subFolder ?? 'Allgemein';
            if (!themeMap.has(groupKey)) {
                themeMap.set(groupKey, {
                    id: groupKey,
                    rawName,
                    customTitle: cleanFolderTitle(rawName, stripPrefix),
                    enabled: true,
                    items: [],
                });
            }
            const url = URL.createObjectURL(file);
            blobUrls.push(url);
            themeMap.get(groupKey)!.items.push({
                key: `${isVideo ? 'v' : 'i'}:${relativePath}`,
                type: isVideo ? 'video' : 'image',
                name: file.name,
                url,
                file,
                relativePath,
            });
        }
    }

    const themes = Array.from(themeMap.values()).sort((a, b) => {
        if (a.id === '__Allgemein__') return -1;
        if (b.id === '__Allgemein__') return 1;
        return collator.compare(a.rawName, b.rawName);
    });

    themes.forEach((theme) => {
        theme.items.sort((a, b) => collator.compare(a.name, b.name));
    });

    audioFiles.sort((a, b) => collator.compare(a.name, b.name));

    return { rootFolderName, themes, audioFiles, blobUrls, configFile };
}

export function parseFileList(fileList: FileList | File[], stripPrefix: boolean): ParsedMediaLibrary {
    const files = Array.from(fileList || []);
    const entries: ParsedEntryFile[] = files.map((file) => ({
        file,
        relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
    return parseEntryFiles(entries, stripPrefix);
}

interface FileSystemEntryLike {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath: string;
}

interface FileSystemFileEntryLike extends FileSystemEntryLike {
    file: (success: (file: File) => void, error?: (err: unknown) => void) => void;
}

interface FileSystemDirectoryReaderLike {
    readEntries: (
        success: (entries: FileSystemEntryLike[]) => void,
        error?: (err: unknown) => void
    ) => void;
}

interface FileSystemDirectoryEntryLike extends FileSystemEntryLike {
    createReader: () => FileSystemDirectoryReaderLike;
}

function readAllDirectoryEntries(dirEntry: FileSystemDirectoryEntryLike): Promise<FileSystemEntryLike[]> {
    return new Promise((resolve) => {
        const reader = dirEntry.createReader();
        const collected: FileSystemEntryLike[] = [];

        const readBatch = () => {
            reader.readEntries(
                (batch) => {
                    if (!batch.length) {
                        resolve(collected);
                    } else {
                        collected.push(...batch);
                        readBatch();
                    }
                },
                () => resolve(collected)
            );
        };

        readBatch();
    });
}

function getFileFromEntry(entry: FileSystemFileEntryLike): Promise<File | null> {
    return new Promise((resolve) => {
        entry.file(
            (file) => resolve(file),
            () => resolve(null)
        );
    });
}

async function traverseEntry(
    entry: FileSystemEntryLike,
    parentPath: string,
    out: ParsedEntryFile[]
): Promise<void> {
    const currentPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;
    if (entry.isFile) {
        const file = await getFileFromEntry(entry as FileSystemFileEntryLike);
        if (file) {
            out.push({ file, relativePath: currentPath });
        }
    } else if (entry.isDirectory) {
        const children = await readAllDirectoryEntries(entry as FileSystemDirectoryEntryLike);
        for (const child of children) {
            await traverseEntry(child, currentPath, out);
        }
    }
}

export async function parseDataTransfer(
    dataTransfer: DataTransfer,
    stripPrefix: boolean
): Promise<ParsedMediaLibrary> {
    const items = Array.from(dataTransfer.items || []);
    const entriesWithWebkit = items
        .map((item) => {
            const getter = (item as DataTransferItem & { webkitGetAsEntry?: () => FileSystemEntryLike | null })
                .webkitGetAsEntry;
            return getter ? getter.call(item) : null;
        })
        .filter((e): e is FileSystemEntryLike => e !== null);

    if (entriesWithWebkit.length > 0) {
        const collected: ParsedEntryFile[] = [];
        for (const entry of entriesWithWebkit) {
            await traverseEntry(entry, '', collected);
        }
        return parseEntryFiles(collected, stripPrefix);
    }

    return parseFileList(dataTransfer.files, stripPrefix);
}

// File System Access API (Chrome / Edge / Chromium) for direct snapshow.json write-back
type FileSystemPermissionMode = 'read' | 'readwrite';

interface FileSystemWritableStreamLike {
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
    kind: 'file';
    name: string;
    getFile: () => Promise<File>;
    createWritable: () => Promise<FileSystemWritableStreamLike>;
}

export interface FileSystemDirectoryHandleLike {
    kind: 'directory';
    name: string;
    values: () => AsyncIterable<FileSystemDirectoryHandleLike | FileSystemFileHandleLike>;
    getFileHandle: (
        name: string,
        options?: { create?: boolean }
    ) => Promise<FileSystemFileHandleLike>;
    queryPermission?: (descriptor: { mode: FileSystemPermissionMode }) => Promise<PermissionState>;
    requestPermission?: (descriptor: { mode: FileSystemPermissionMode }) => Promise<PermissionState>;
}

type WindowWithDirectoryPicker = Window & {
    showDirectoryPicker?: (options?: {
        id?: string;
        mode?: FileSystemPermissionMode;
    }) => Promise<FileSystemDirectoryHandleLike>;
};

export function isDirectoryPickerSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof (window as WindowWithDirectoryPicker).showDirectoryPicker === 'function';
}

async function traverseDirectoryHandle(
    dirHandle: FileSystemDirectoryHandleLike,
    parentPath: string,
    out: ParsedEntryFile[]
): Promise<void> {
    for await (const handle of dirHandle.values()) {
        const currentPath = parentPath ? `${parentPath}/${handle.name}` : handle.name;
        if (handle.kind === 'file') {
            try {
                const file = await handle.getFile();
                out.push({ file, relativePath: currentPath });
            } catch {
                // Skip unreadable files
            }
        } else if (handle.kind === 'directory') {
            await traverseDirectoryHandle(handle, currentPath, out);
        }
    }
}

export interface DirectoryPickerResult {
    library: ParsedMediaLibrary;
    directoryHandle: FileSystemDirectoryHandleLike;
}

export async function openFolderWithPicker(
    stripPrefix: boolean
): Promise<DirectoryPickerResult | null> {
    const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker;
    if (!picker) {
        throw new Error('UNSUPPORTED');
    }

    let dirHandle: FileSystemDirectoryHandleLike;
    try {
        dirHandle = await picker.call(window, { id: 'snapshow-folder', mode: 'readwrite' });
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
            return null;
        }
        throw err;
    }

    const collected: ParsedEntryFile[] = [];
    await traverseDirectoryHandle(dirHandle, dirHandle.name, collected);
    return {
        library: parseEntryFiles(collected, stripPrefix),
        directoryHandle: dirHandle,
    };
}

export interface ReopenedFolderResult {
    library: ParsedMediaLibrary;
    writable: boolean;
}

export async function readFolderFromHandle(
    dirHandle: FileSystemDirectoryHandleLike,
    stripPrefix: boolean
): Promise<ReopenedFolderResult> {
    let writable = true;
    if (dirHandle.requestPermission) {
        let rw: PermissionState = 'denied';
        try {
            // Call requestPermission FIRST without a preceding await so browser user activation stays intact
            rw = await dirHandle.requestPermission({ mode: 'readwrite' });
        } catch {
            rw = 'denied';
        }
        if (rw === 'granted') {
            writable = true;
        } else {
            writable = false;
            let ro: PermissionState = 'denied';
            if (dirHandle.queryPermission) {
                ro = await dirHandle
                    .queryPermission({ mode: 'read' })
                    .catch(() => 'denied' as PermissionState);
            }
            if (ro !== 'granted') {
                ro = await dirHandle
                    .requestPermission({ mode: 'read' })
                    .catch(() => 'denied' as PermissionState);
            }
            if (ro !== 'granted') {
                throw new Error('PERMISSION_DENIED');
            }
        }
    } else if (dirHandle.queryPermission) {
        const rwCurrent = await dirHandle.queryPermission({ mode: 'readwrite' });
        writable = rwCurrent === 'granted';
        if (!writable) {
            const roCurrent = await dirHandle.queryPermission({ mode: 'read' });
            if (roCurrent !== 'granted') {
                throw new Error('PERMISSION_DENIED');
            }
        }
    }

    const collected: ParsedEntryFile[] = [];
    await traverseDirectoryHandle(dirHandle, dirHandle.name, collected);
    return {
        library: parseEntryFiles(collected, stripPrefix),
        writable,
    };
}

export async function writeConfigToDirectorySilent(
    dirHandle: FileSystemDirectoryHandleLike,
    filename: string,
    jsonContent: string
): Promise<boolean> {
    if (dirHandle.queryPermission) {
        const current = await dirHandle.queryPermission({ mode: 'readwrite' });
        if (current !== 'granted') {
            return false;
        }
    }

    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(jsonContent);
    await writable.close();
    return true;
}

export async function writeConfigToDirectory(
    dirHandle: FileSystemDirectoryHandleLike,
    filename: string,
    jsonContent: string
): Promise<void> {
    if (dirHandle.queryPermission) {
        const current = await dirHandle.queryPermission({ mode: 'readwrite' });
        if (current !== 'granted' && dirHandle.requestPermission) {
            const requested = await dirHandle.requestPermission({ mode: 'readwrite' });
            if (requested !== 'granted') {
                throw new Error('PERMISSION_DENIED');
            }
        }
    }

    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(jsonContent);
    await writable.close();
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
    const out = [...arr];
    let state = (seed >>> 0) || 1;
    const nextRand = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

export function sortThemeItems(
    items: ThemeGroup['items'],
    mediaSort: PlayerSettings['mediaSort'],
    manualOrder?: string[],
    mediaTimestamps?: Record<string, number>
): ThemeGroup['items'] {
    const compareDefault = (a: ThemeGroup['items'][number], b: ThemeGroup['items'][number]) => {
        if (mediaSort === 'date') {
            const tsA = mediaTimestamps?.[a.key] ?? a.file?.lastModified ?? Number.MAX_SAFE_INTEGER;
            const tsB = mediaTimestamps?.[b.key] ?? b.file?.lastModified ?? Number.MAX_SAFE_INTEGER;
            if (tsA !== tsB) return tsA - tsB;
        }
        return collator.compare(a.name, b.name);
    };

    const sortedDefault = [...items].sort(compareDefault);
    if (!manualOrder || manualOrder.length === 0) {
        return sortedDefault;
    }

    const posMap = new Map<string, number>();
    manualOrder.forEach((key, idx) => {
        if (!posMap.has(key)) posMap.set(key, idx);
    });

    return sortedDefault.sort((a, b) => {
        const pA = posMap.get(a.key);
        const pB = posMap.get(b.key);
        if (pA !== undefined && pB !== undefined) return pA - pB;
        if (pA !== undefined) return -1;
        if (pB !== undefined) return 1;
        return compareDefault(a, b);
    });
}

export function buildSequence(
    themes: ThemeGroup[],
    settings: PlayerSettings,
    hiddenKeys?: Set<string>,
    shuffleSeed = 1,
    mediaTimestamps?: Record<string, number>,
    favoriteKeys?: Set<string>,
    chapterMediaOrders?: Record<string, string[]>
): SequenceSlide[] {
    const seq: SequenceSlide[] = [];
    const activeThemes = themes
        .filter((t) => t.enabled)
        .map((t) => ({
            ...t,
            items: hiddenKeys && hiddenKeys.size > 0 ? t.items.filter((i) => !hiddenKeys.has(i.key)) : t.items,
        }))
        .filter((t) => t.items.length > 0);
    if (!activeThemes.length) return seq;

    const firstImage = activeThemes.flatMap((t) => t.items).find((i) => i.type === 'image');
    const firstBgUrl = firstImage ? firstImage.url : '';

    if (settings.introEnabled) {
        const introTitle = settings.introTitle.trim() || 'Präsentation';
        seq.push({
            slideKey: 'intro',
            type: 'intro',
            title: introTitle,
            subtitle: settings.introSubtitle.trim(),
            bgUrl: firstBgUrl,
            themeId: '__intro__',
            themeIndex: -1,
            themeTitle: introTitle,
            durationMs: settings.introDuration * 1000,
        });
    }

    if (settings.slideShuffle === 'all') {
        const combined = activeThemes.flatMap((theme, tIdx) => {
            const displayTitle = theme.customTitle.trim() || theme.rawName;
            return theme.items.map((media) => ({
                media,
                themeId: theme.id,
                themeRawName: theme.rawName,
                themeIndex: tIdx,
                themeTitle: displayTitle,
            }));
        });
        const shuffled = seededShuffle(combined, shuffleSeed);
        shuffled.forEach((entry, idx) => {
            const isFav = entry.media.type === 'image' && Boolean(favoriteKeys?.has(entry.media.key));
            seq.push({
                slideKey: entry.media.key,
                type: entry.media.type,
                url: entry.media.url,
                name: entry.media.name,
                durationSec: entry.media.durationSec,
                exifDate: entry.media.exifDate,
                themeId: entry.themeId,
                themeRawName: entry.themeRawName,
                themeIndex: entry.themeIndex,
                themeTitle: entry.themeTitle,
                mediaNumber: idx + 1,
                mediaTotal: shuffled.length,
                durationMs: settings.slideDuration * 1000 * (isFav ? 2 : 1),
            });
        });
    } else {
        activeThemes.forEach((theme, tIdx) => {
            const displayTitle = theme.customTitle.trim() || theme.rawName;
            const manualOrder = chapterMediaOrders?.[theme.rawName];
            const baseItems = sortThemeItems(theme.items, settings.mediaSort, manualOrder, mediaTimestamps);
            const orderedItems =
                settings.slideShuffle === 'theme'
                    ? seededShuffle(baseItems, shuffleSeed + tIdx * 997)
                    : baseItems;
            const pCount = orderedItems.filter((i) => i.type === 'image').length;
            const vCount = orderedItems.filter((i) => i.type === 'video').length;
            const themeFirstImg = orderedItems.find((i) => i.type === 'image');

            if (settings.titleEnabled) {
                seq.push({
                    slideKey: `title:${theme.id}`,
                    type: 'title',
                    title: displayTitle,
                    photoCount: pCount,
                    videoCount: vCount,
                    bgUrl: themeFirstImg ? themeFirstImg.url : '',
                    themeId: theme.id,
                    themeRawName: theme.rawName,
                    themeIndex: tIdx,
                    themeTitle: displayTitle,
                    durationMs: settings.titleDuration * 1000,
                });
            }

            orderedItems.forEach((media, mIdx) => {
                const isFav = media.type === 'image' && Boolean(favoriteKeys?.has(media.key));
                seq.push({
                    slideKey: media.key,
                    type: media.type,
                    url: media.url,
                    name: media.name,
                    durationSec: media.durationSec,
                    exifDate: media.exifDate,
                    themeId: theme.id,
                    themeRawName: theme.rawName,
                    themeIndex: tIdx,
                    themeTitle: displayTitle,
                    mediaNumber: mIdx + 1,
                    mediaTotal: orderedItems.length,
                    durationMs: settings.slideDuration * 1000 * (isFav ? 2 : 1),
                });
            });
        });
    }

    if (settings.outroEnabled) {
        const outroTitle = settings.outroTitle.trim() || 'Vielen Dank!';
        const lastImage = [...activeThemes]
            .reverse()
            .flatMap((t) => [...t.items].reverse())
            .find((i) => i.type === 'image');
        seq.push({
            slideKey: 'outro',
            type: 'outro',
            title: outroTitle,
            subtitle: settings.outroSubtitle.trim(),
            bgUrl: lastImage ? lastImage.url : firstBgUrl,
            themeId: '__outro__',
            themeIndex: -1,
            themeTitle: outroTitle,
            durationMs: settings.outroDuration * 1000,
        });
    }

    return seq;
}

const DEFAULT_UNKNOWN_VIDEO_ESTIMATE_SEC = 15;

export function estimateTotalDurationSec(
    themes: ThemeGroup[],
    settings: PlayerSettings,
    videoDurations: Record<string, number>,
    hiddenKeys?: Set<string>,
    favoriteKeys?: Set<string>
): number {
    const activeThemes = themes
        .filter((t) => t.enabled)
        .map((t) => ({
            ...t,
            items: hiddenKeys && hiddenKeys.size > 0 ? t.items.filter((i) => !hiddenKeys.has(i.key)) : t.items,
        }))
        .filter((t) => t.items.length > 0);
    if (!activeThemes.length) return 0;

    let total = 0;
    if (settings.introEnabled) total += settings.introDuration;

    for (const theme of activeThemes) {
        if (settings.titleEnabled && settings.slideShuffle !== 'all') {
            total += settings.titleDuration;
        }
        for (const item of theme.items) {
            if (item.type === 'image') {
                const isFav = Boolean(favoriteKeys?.has(item.key));
                total += settings.slideDuration * (isFav ? 2 : 1);
            } else {
                const known = videoDurations[item.key] ?? item.durationSec;
                const rawSec = known && Number.isFinite(known) && known > 0
                    ? known
                    : DEFAULT_UNKNOWN_VIDEO_ESTIMATE_SEC;
                total +=
                    settings.videoMaxDuration > 0
                        ? Math.min(rawSec, settings.videoMaxDuration)
                        : rawSec;
            }
        }
    }

    if (settings.outroEnabled) total += settings.outroDuration;
    return total;
}

export function formatRemainingTime(totalSeconds: number): string {
    const secs = Math.max(0, Math.round(totalSeconds));
    if (secs < 60) return `noch ca. ${secs} Sek.`;
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0 ? `noch ca. ${hrs} Std. ${remMins} Min.` : `noch ca. ${hrs} Std.`;
    }
    return `noch ca. ${mins}:${String(remSecs).padStart(2, '0')} Min.`;
}

export function formatDurationEstimate(totalSeconds: number): string {
    const secs = Math.max(0, Math.round(totalSeconds));
    if (secs < 60) return `ca. ${secs} Sek.`;
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMins = mins % 60;
        return remMins > 0 ? `ca. ${hrs} Std. ${remMins} Min.` : `ca. ${hrs} Std.`;
    }
    return remSecs >= 15 ? `ca. ${mins}:${String(remSecs).padStart(2, '0')} Min.` : `ca. ${mins} Min.`;
}

export function probeVideoDuration(url: string): Promise<number | null> {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;

        const finish = (val: number | null) => {
            video.onloadedmetadata = null;
            video.onerror = null;
            video.removeAttribute('src');
            video.load();
            resolve(val);
        };

        const timeout = window.setTimeout(() => finish(null), 5000);

        video.onloadedmetadata = () => {
            window.clearTimeout(timeout);
            finish(Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null);
        };
        video.onerror = () => {
            window.clearTimeout(timeout);
            finish(null);
        };

        video.src = url;
    });
}

export function extractThemeOverrides(themes: ThemeGroup[]): ThemePresetOverride[] {
    return themes.map((t, index) => ({
        rawName: t.rawName,
        customTitle: t.customTitle,
        enabled: t.enabled,
        order: index,
    }));
}

export function applyThemeOverrides(
    themes: ThemeGroup[],
    overrides?: ThemePresetOverride[]
): ThemeGroup[] {
    if (!overrides || !overrides.length) return themes;

    const byRawName = new Map(overrides.map((o) => [o.rawName.toLowerCase(), o]));
    const updated = themes.map((theme, originalIndex) => {
        const match = byRawName.get(theme.rawName.toLowerCase());
        if (!match) {
            return { theme, order: overrides.length + originalIndex };
        }
        return {
            theme: {
                ...theme,
                customTitle: match.customTitle,
                enabled: match.enabled,
            },
            order: match.order,
        };
    });

    updated.sort((a, b) => a.order - b.order);
    return updated.map((entry) => entry.theme);
}

export function findPreservedSlideIndex(
    newSequence: SequenceSlide[],
    previousSlide: SequenceSlide | null
): number {
    if (!newSequence.length || !previousSlide) return 0;

    // 1. Exact media / title / intro key match
    const exactIdx = newSequence.findIndex((s) => s.slideKey === previousSlide.slideKey);
    if (exactIdx !== -1) return exactIdx;

    // 2. Same theme start (title card or first media of that theme)
    const themeIdx = newSequence.findIndex((s) => s.themeId === previousSlide.themeId);
    if (themeIdx !== -1) return themeIdx;

    // 3. Fallback to first slide
    return 0;
}
