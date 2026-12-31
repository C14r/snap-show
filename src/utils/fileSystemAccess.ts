import { Lang } from '@/i18n';
import { ParsedEntryFile, ParsedMediaLibrary, parseEntryFiles } from '@/utils/mediaLoader';

export type FileSystemPermissionMode = 'read' | 'readwrite';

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
    stripPrefix: boolean,
    lang: Lang = 'en'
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
        library: parseEntryFiles(collected, stripPrefix, lang),
        directoryHandle: dirHandle,
    };
}

export interface ReopenedFolderResult {
    library: ParsedMediaLibrary;
    writable: boolean;
}

export async function readFolderFromHandle(
    dirHandle: FileSystemDirectoryHandleLike,
    stripPrefix: boolean,
    lang: Lang = 'en'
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
        library: parseEntryFiles(collected, stripPrefix, lang),
        writable,
    };
}

async function writeTextFile(
    dirHandle: FileSystemDirectoryHandleLike,
    filename: string,
    content: string
): Promise<void> {
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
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
    await writeTextFile(dirHandle, filename, jsonContent);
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
    await writeTextFile(dirHandle, filename, jsonContent);
}
