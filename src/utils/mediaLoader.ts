import {
    ALT_NOTES_FILENAMES,
    AUDIO_EXTS,
    AUDIO_FOLDER_NAMES,
    AudioTrack,
    FOLDER_CONFIG_FILENAME,
    IMAGE_EXTS,
    ThemeGroup,
    VIDEO_EXTS,
} from '@/types/player';
import { Lang, getCollatorForLang, getMessages } from '@/i18n';
import {
    cleanFolderTitle,
    getExtension,
    isIgnoredSystemFile,
    stripExtension,
} from '@/utils/fileUtils';

// Re-export cohesive modules for backwards-compatible imports
export {
    cleanFilenameTitle,
    cleanFolderTitle,
    getExtension,
    stripExtension,
} from '@/utils/fileUtils';
export {
    type DirectoryPickerResult,
    type FileSystemDirectoryHandleLike,
    type ReopenedFolderResult,
    isDirectoryPickerSupported,
    openFolderWithPicker,
    readFolderFromHandle,
    writeConfigToDirectory,
    writeConfigToDirectorySilent,
} from '@/utils/fileSystemAccess';
export {
    applyThemeOverrides,
    buildSequence,
    estimateTotalDurationSec,
    extractThemeOverrides,
    findPreservedSlideIndex,
    getActiveThemes,
    getEffectiveVideoDurationSec,
    sortThemeItems,
} from '@/utils/sequenceBuilder';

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
    notesFile?: File;
}

export function parseEntryFiles(
    entries: ParsedEntryFile[],
    stripPrefix: boolean,
    lang: Lang = 'en'
): ParsedMediaLibrary {
    const collator = getCollatorForLang(lang);
    const msgs = getMessages(lang);
    const themeMap = new Map<string, ThemeGroup>();
    const audioFiles: AudioTrack[] = [];
    const blobUrls: string[] = [];
    let configFile: File | undefined;
    let notesFile: File | undefined;
    let rootFolderName = msgs.defaults.selectedFiles;

    const allHaveSlash =
        entries.length > 0 && entries.every((e) => e.relativePath.includes('/'));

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

        if (isIgnoredSystemFile(file.name, parts)) {
            continue;
        }

        if (!subFolder && file.name.toLowerCase() === FOLDER_CONFIG_FILENAME) {
            configFile = file;
            continue;
        }

        if (!subFolder && ALT_NOTES_FILENAMES.has(file.name.toLowerCase())) {
            // Prefer notes.md over moderation.md if both exist
            if (!notesFile || file.name.toLowerCase() === 'notes.md') {
                notesFile = file;
            }
            continue;
        }

        if (AUDIO_EXTS.has(ext)) {
            const relParts = hasCommonRoot ? parts.slice(1) : parts;
            if (!subFolder || AUDIO_FOLDER_NAMES.has(subFolder.toLowerCase())) {
                const url = URL.createObjectURL(file);
                blobUrls.push(url);
                audioFiles.push({
                    name: stripExtension(file.name),
                    url,
                    file,
                    relativePath,
                });
            } else if (
                relParts.length === 2 ||
                (relParts.length === 3 && AUDIO_FOLDER_NAMES.has(relParts[1].toLowerCase()))
            ) {
                const url = URL.createObjectURL(file);
                blobUrls.push(url);
                audioFiles.push({
                    name: stripExtension(file.name),
                    url,
                    file,
                    relativePath,
                    themeId: subFolder,
                });
            }
            continue;
        }

        const isImage = IMAGE_EXTS.has(ext);
        const isVideo = VIDEO_EXTS.has(ext);
        if (isImage || isVideo) {
            const groupKey = subFolder ?? '__Allgemein__';
            const rawName = subFolder ?? msgs.defaults.generalChapter;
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

    return { rootFolderName, themes, audioFiles, blobUrls, configFile, notesFile };
}

export function parseFileList(
    fileList: FileList | File[],
    stripPrefix: boolean,
    lang: Lang = 'en'
): ParsedMediaLibrary {
    const files = Array.from(fileList || []);
    const entries: ParsedEntryFile[] = files.map((file) => ({
        file,
        relativePath:
            (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
    return parseEntryFiles(entries, stripPrefix, lang);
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

function readAllDirectoryEntries(
    dirEntry: FileSystemDirectoryEntryLike
): Promise<FileSystemEntryLike[]> {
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
    stripPrefix: boolean,
    lang: Lang = 'en'
): Promise<ParsedMediaLibrary> {
    const items = Array.from(dataTransfer.items || []);
    const entriesWithWebkit = items
        .map((item) => {
            const getter = (
                item as DataTransferItem & { webkitGetAsEntry?: () => FileSystemEntryLike | null }
            ).webkitGetAsEntry;
            return getter ? getter.call(item) : null;
        })
        .filter((e): e is FileSystemEntryLike => e !== null);

    if (entriesWithWebkit.length > 0) {
        const collected: ParsedEntryFile[] = [];
        for (const entry of entriesWithWebkit) {
            await traverseEntry(entry, '', collected);
        }
        return parseEntryFiles(collected, stripPrefix, lang);
    }

    return parseFileList(dataTransfer.files, stripPrefix, lang);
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
