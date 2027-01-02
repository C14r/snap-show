import { NOTES_FILENAME, ThemeGroup } from '@/types/player';
import { triggerBlobDownload } from '@/utils/fileUtils';

export interface NotesParseResult {
    notes: Record<string, string>;
    matchedCount: number;
    unmatched: string[];
}

export interface SerializeNotesParams {
    title?: string;
    themes: ThemeGroup[];
    notes: Record<string, string>;
    remapKey?: (key: string) => string;
}

export type NotesImportMode = 'merge' | 'replace';

function normalizeName(value: string): string {
    return value.trim().toLowerCase();
}

function isIntroHeading(heading: string): boolean {
    const n = normalizeName(heading);
    return n === 'intro' || n === 'start' || n === 'einführung' || n === 'welcome' || n === 'opening';
}

function isOutroHeading(heading: string): boolean {
    const n = normalizeName(heading);
    return n === 'outro' || n === 'ende' || n === 'end' || n === 'abschluss' || n === 'closing';
}

function parseRouteHeading(heading: string): string | null {
    const trimmed = heading.trim();
    const match = trimmed.match(/^(?:route|karte|map)\s*[:–—-]\s*(.+)$/i);
    return match ? match[1].trim() : null;
}

function isRouteSubheading(heading: string): boolean {
    const n = normalizeName(heading);
    return n === 'route' || n === '[route]' || n === 'map' || n === 'karte' || n === 'routenkarte';
}

function trimBlankLines(lines: string[]): string {
    let start = 0;
    let end = lines.length;
    while (start < end && lines[start].trim() === '') start += 1;
    while (end > start && lines[end - 1].trim() === '') end -= 1;
    return lines.slice(start, end).join('\n');
}

function findThemeByHeading(themes: ThemeGroup[], heading: string): ThemeGroup | undefined {
    const target = normalizeName(heading);
    if (!target) return undefined;
    return themes.find(
        (t) =>
            normalizeName(t.rawName) === target ||
            normalizeName(t.customTitle) === target ||
            normalizeName(t.id) === target
    );
}

/**
 * Serializes presenter notes into a clean, human-readable Markdown document
 * using chapter names as `##` headings and filenames as `###` headings.
 */
export function serializeNotesMarkdown({
    title,
    themes,
    notes,
}: SerializeNotesParams): string {
    const nonEmptyEntries = Object.entries(notes).filter(([, val]) => val.trim().length > 0);
    if (nonEmptyEntries.length === 0) return '';

    const usedKeys = new Set<string>();
    const sections: string[] = [];

    const cleanTitle = title?.trim();
    if (cleanTitle) {
        sections.push(`# ${cleanTitle}`);
    }

    const introNote = notes['intro']?.trim();
    if (introNote) {
        usedKeys.add('intro');
        sections.push(`## Intro\n${introNote}`);
    }

    for (const theme of themes) {
        const chapterHeading = theme.rawName || theme.customTitle || theme.id;
        const chapterBlocks: string[] = [];

        const titleKey = `title:${theme.id}`;
        const chapterTitleNote = notes[titleKey]?.trim();
        if (chapterTitleNote) {
            usedKeys.add(titleKey);
            chapterBlocks.push(chapterTitleNote);
        }

        const mapKey = `map:${theme.id}`;
        const mapNote = notes[mapKey]?.trim();
        if (mapNote) {
            usedKeys.add(mapKey);
            chapterBlocks.push(`### Route\n${mapNote}`);
        }

        for (const item of theme.items) {
            const itemNote = notes[item.key]?.trim();
            if (!itemNote) continue;
            usedKeys.add(item.key);
            chapterBlocks.push(`### ${item.name}\n${itemNote}`);
        }

        if (chapterBlocks.length > 0) {
            sections.push(`## ${chapterHeading}\n${chapterBlocks.join('\n\n')}`);
        }
    }

    const outroNote = notes['outro']?.trim();
    if (outroNote) {
        usedKeys.add('outro');
        sections.push(`## Outro\n${outroNote}`);
    }

    // Keep any unmatched notes (e.g. from hidden/unloaded chapters) so nothing is silently lost
    const orphans = nonEmptyEntries.filter(([key]) => !usedKeys.has(key));
    if (orphans.length > 0) {
        const orphanBlocks = orphans.map(([key, text]) => `### ${key}\n${text.trim()}`);
        sections.push(`## Weitere Notizen\n${orphanBlocks.join('\n\n')}`);
    }

    return `${sections.join('\n\n').trim()}\n`;
}

/**
 * Parses a Markdown notes file (`notes.md` / `moderation.md`) and maps
 * sections back onto SnapShow slide keys using chapters and filenames.
 */
export function parseNotesMarkdown(markdown: string, themes: ThemeGroup[]): NotesParseResult {
    const cleaned = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const lines = cleaned.split('\n');

    const itemByKey = new Map<string, string>();
    const globalItemsByName = new Map<string, string[]>();
    const chapterItemsByName = new Map<string, Map<string, string>>();

    for (const theme of themes) {
        const nameMap = new Map<string, string>();
        for (const item of theme.items) {
            itemByKey.set(item.key, item.key);
            const norm = normalizeName(item.name);
            nameMap.set(norm, item.key);
            const list = globalItemsByName.get(norm) ?? [];
            list.push(item.key);
            globalItemsByName.set(norm, list);
        }
        chapterItemsByName.set(theme.id, nameMap);
    }

    const notes: Record<string, string> = {};
    const unmatched: string[] = [];
    const matchedKeys = new Set<string>();

    let currentChapterHeading: string | null = null;
    let currentChapterTheme: ThemeGroup | undefined;
    let currentSubheading: string | null = null;
    let currentTarget: { kind: 'intro' | 'outro' | 'title' | 'map' | 'media' | 'orphan'; key?: string; label: string } | null = null;
    let buffer: string[] = [];

    const flush = () => {
        if (!currentTarget) {
            buffer = [];
            return;
        }
        const body = trimBlankLines(buffer);
        buffer = [];
        if (!body) return;

        if (currentTarget.key) {
            notes[currentTarget.key] = notes[currentTarget.key]
                ? `${notes[currentTarget.key]}\n\n${body}`
                : body;
            matchedKeys.add(currentTarget.key);
        } else if (currentTarget.kind !== 'orphan') {
            unmatched.push(currentTarget.label);
        }
    };

    const resolveMediaHeading = (heading: string): { key?: string; label: string } => {
        const trimmed = heading.trim();
        const label = currentChapterHeading ? `${currentChapterHeading} / ${trimmed}` : trimmed;

        if (itemByKey.has(trimmed)) {
            return { key: trimmed, label };
        }

        const norm = normalizeName(trimmed);
        if (currentChapterTheme) {
            const chapterHit = chapterItemsByName.get(currentChapterTheme.id)?.get(norm);
            if (chapterHit) return { key: chapterHit, label };
        }

        const globalHits = globalItemsByName.get(norm);
        if (globalHits && globalHits.length >= 1) {
            return { key: globalHits[0], label };
        }

        return { label };
    };

    for (const line of lines) {
        const h1 = line.match(/^#\s+(.+)$/);
        if (h1 && !line.startsWith('##')) {
            flush();
            currentChapterHeading = null;
            currentChapterTheme = undefined;
            currentSubheading = null;
            currentTarget = null;
            continue;
        }

        const h2 = line.match(/^##\s+(.+)$/);
        if (h2 && !line.startsWith('###')) {
            flush();
            const heading = h2[1].trim();
            currentChapterHeading = heading;
            currentSubheading = null;

            if (isIntroHeading(heading)) {
                currentChapterTheme = undefined;
                currentTarget = { kind: 'intro', key: 'intro', label: heading };
            } else if (isOutroHeading(heading)) {
                currentChapterTheme = undefined;
                currentTarget = { kind: 'outro', key: 'outro', label: heading };
            } else if (normalizeName(heading) === 'weitere notizen' || normalizeName(heading) === 'other notes') {
                currentChapterTheme = undefined;
                currentTarget = { kind: 'orphan', label: heading };
            } else {
                const routeName = parseRouteHeading(heading);
                if (routeName) {
                    const routeTheme = findThemeByHeading(themes, routeName);
                    currentChapterTheme = routeTheme;
                    currentTarget = {
                        kind: 'map',
                        key: routeTheme ? `map:${routeTheme.id}` : undefined,
                        label: heading,
                    };
                } else {
                    const theme = findThemeByHeading(themes, heading);
                    currentChapterTheme = theme;
                    currentTarget = {
                        kind: 'title',
                        key: theme ? `title:${theme.id}` : undefined,
                        label: heading,
                    };
                }
            }
            continue;
        }

        const h3 = line.match(/^###\s+(.+)$/);
        if (h3 && !line.startsWith('####')) {
            flush();
            const heading = h3[1].trim();
            currentSubheading = heading;

            if (isIntroHeading(heading) && !currentChapterTheme) {
                currentTarget = { kind: 'intro', key: 'intro', label: heading };
            } else if (isOutroHeading(heading) && !currentChapterTheme) {
                currentTarget = { kind: 'outro', key: 'outro', label: heading };
            } else if (isRouteSubheading(heading) && currentChapterTheme) {
                currentTarget = {
                    kind: 'map',
                    key: `map:${currentChapterTheme.id}`,
                    label: `${currentChapterHeading ?? ''} / ${heading}`.trim(),
                };
            } else {
                const resolved = resolveMediaHeading(heading);
                currentTarget = {
                    kind: 'media',
                    key: resolved.key,
                    label: resolved.label,
                };
            }
            continue;
        }

        if (currentTarget || currentSubheading) {
            buffer.push(line);
        }
    }

    flush();

    return {
        notes,
        matchedCount: matchedKeys.size,
        unmatched: Array.from(new Set(unmatched)),
    };
}

export function exportNotesMarkdownFile(content: string, filename = NOTES_FILENAME): void {
    triggerBlobDownload(
        new Blob([content], { type: 'text/markdown;charset=utf-8' }),
        filename,
        1000
    );
}
