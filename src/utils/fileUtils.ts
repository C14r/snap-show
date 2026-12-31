export const MIME_BY_EXT: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
    avif: 'image/avif',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    ogv: 'video/ogg',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    json: 'application/json',
};

export function getExtension(filename: string): string {
    const idx = filename.lastIndexOf('.');
    return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function stripExtension(filename: string): string {
    const idx = filename.lastIndexOf('.');
    return idx > 0 ? filename.slice(0, idx) : filename;
}

export function getMimeTypeByFilename(filename: string, explicitMime?: string): string {
    const trimmed = explicitMime?.trim();
    if (trimmed) return trimmed;
    const ext = getExtension(filename);
    return ext ? MIME_BY_EXT[ext] ?? '' : '';
}

export function normalizeSlashPath(path: string): string {
    return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
}

export function isIgnoredSystemFile(filename: string, pathParts?: string[]): boolean {
    if (!filename || filename.startsWith('.') || filename.toLowerCase() === 'thumbs.db') {
        return true;
    }
    if (pathParts && pathParts.some((p) => p === '__MACOSX')) {
        return true;
    }
    return false;
}

export function yieldToMainThread(): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, 0);
    });
}

export function triggerBlobDownload(blob: Blob, filename: string, revokeDelayMs = 2000): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), revokeDelayMs);
}

export function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
    if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= items.length ||
        toIndex >= items.length
    ) {
        return items;
    }
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
}

function cleanDisplayTitle(baseText: string, stripPrefix: boolean): string {
    let result = baseText.trim();
    if (stripPrefix) {
        result = result.replace(/^\d+[\s._-]+/, '');
    }
    result = result.replace(/[_]+/g, ' ').trim();
    return result || baseText;
}

export function cleanFolderTitle(name: string, stripPrefix: boolean): string {
    return cleanDisplayTitle(name, stripPrefix);
}

export function cleanFilenameTitle(filename: string, stripPrefix: boolean): string {
    return cleanDisplayTitle(stripExtension(filename), stripPrefix);
}
