import { DragEvent, KeyboardEvent, useRef, useState } from 'react';
import {
    ArrowCounterClockwise,
    ArrowDown,
    ArrowUp,
    BookOpen,
    ClockCounterClockwise,
    CloudArrowUp,
    DotsSixVertical,
    FileArchive,
    FileCode,
    FloppyDisk,
    FolderOpen,
    FrameCorners,
    GithubLogo,
    Images,
    MusicNotes,
    Play,
    Shuffle,
    SlidersHorizontal,
    Slideshow,
    SquaresFour,
    UploadSimple,
    X,
} from '@phosphor-icons/react';
import {
    AudioTrack,
    CaptionMode,
    MediaDesignPreset,
    MediaSortMode,
    PlayerSettings,
    PortraitMode,
    PresenterKeyMode,
    SlideShuffleMode,
    ThemeGroup,
    TitleDesignPreset,
    TransitionStyle,
    VideoAudioMode,
    ZipProgress,
} from '../types/player';
import { formatDurationEstimate, formatMediaCount, formatSeconds } from '../utils/mediaLoader';
import { DesignPresetsPanel } from './DesignPresetsPanel';
import { HelpTabContent } from './HelpTabContent';
import { PWAInstallButton } from './PWAInstallButton';

export type SetupTab = 'media' | 'design' | 'audio' | 'control' | 'help';

const TABS: {
    id: SetupTab;
    label: string;
    Icon: React.ComponentType<{ size?: number; weight?: 'duotone'; className?: string }>;
}[] = [
    { id: 'media', label: 'Medien', Icon: Images },
    { id: 'design', label: 'Design', Icon: Slideshow },
    { id: 'audio', label: 'Ton', Icon: MusicNotes },
    { id: 'control', label: 'Steuerung', Icon: SlidersHorizontal },
    { id: 'help', label: 'Anleitung', Icon: BookOpen },
];

interface SetupDialogProps {
    open: boolean;
    activeTab: SetupTab;
    isStarted: boolean;
    rootFolderName: string;
    folderConfigStatus: 'loaded' | 'saved' | 'error' | null;
    supportsDirectoryPicker: boolean;
    hasWritableFolder: boolean;
    lastSavedFolderName: string | null;
    themes: ThemeGroup[];
    hiddenMediaKeys: string[];
    audioFiles: AudioTrack[];
    settings: PlayerSettings;
    zipProgress: ZipProgress | null;
    estimatedDurationSec: number;
    onTabChange: (tab: SetupTab) => void;
    onClose: () => void;
    onFolderFilesSelected: (files: FileList) => void;
    onZipFileSelected: (file: File) => void;
    onOpenWritableFolder: () => void;
    onReopenLastFolder: () => void;
    onFolderDropped: (dataTransfer: DataTransfer) => void;
    onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
    onSelectTitlePreset: (preset: TitleDesignPreset) => void;
    onUpdateActiveTitleColors: (patch: { accentColor?: string; textColor?: string }) => void;
    onResetActiveTitleColors: () => void;
    onSelectMediaPreset: (preset: MediaDesignPreset) => void;
    onToggleStripPrefix: (checked: boolean) => void;
    onToggleThemeEnabled: (id: string, enabled: boolean) => void;
    onRenameTheme: (id: string, customTitle: string) => void;
    onMoveTheme: (fromIndex: number, toIndex: number) => void;
    onUnhideMediaKey: (key: string) => void;
    onUnhideAllMedia: () => void;
    onReshuffleSlides: () => void;
    onOpenTestPattern: () => void;
    onOpenOverview: (chapterId?: string) => void;
    onStartOrApply: (mode: 'start' | 'apply' | 'restart') => void;
    onExportZip: () => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
    onImportFolderConfigFile: (file: File) => void;
}

export function SetupDialog({
    open,
    activeTab,
    isStarted,
    rootFolderName,
    folderConfigStatus,
    supportsDirectoryPicker,
    hasWritableFolder,
    lastSavedFolderName,
    themes,
    hiddenMediaKeys,
    audioFiles,
    settings,
    zipProgress,
    estimatedDurationSec,
    onTabChange,
    onClose,
    onFolderFilesSelected,
    onZipFileSelected,
    onOpenWritableFolder,
    onReopenLastFolder,
    onFolderDropped,
    onUpdateSettings,
    onSelectTitlePreset,
    onUpdateActiveTitleColors,
    onResetActiveTitleColors,
    onSelectMediaPreset,
    onToggleStripPrefix,
    onToggleThemeEnabled,
    onRenameTheme,
    onMoveTheme,
    onUnhideMediaKey,
    onUnhideAllMedia,
    onReshuffleSlides,
    onOpenTestPattern,
    onOpenOverview,
    onStartOrApply,
    onExportZip,
    onExportFolderConfig,
    onImportFolderConfigFile,
}: SetupDialogProps) {
    const folderInputRef = useRef<HTMLInputElement | null>(null);
    const zipInputRef = useRef<HTMLInputElement | null>(null);
    const configInputRef = useRef<HTMLInputElement | null>(null);
    const tabRefs = useRef<Record<SetupTab, HTMLButtonElement | null>>({
        media: null,
        design: null,
        audio: null,
        control: null,
        help: null,
    });

    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [draggedThemeIdx, setDraggedThemeIdx] = useState<number | null>(null);
    const [dragOverThemeIdx, setDragOverThemeIdx] = useState<number | null>(null);

    if (!open) return null;

    const hiddenSet = new Set(hiddenMediaKeys);

    const hiddenMediaEntries = themes.flatMap((t) =>
        t.items
            .filter((item) => hiddenSet.has(item.key))
            .map((item) => ({ key: item.key, name: item.name, themeTitle: t.customTitle || t.rawName }))
    );

    const totalPhotos = themes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'image').length,
        0
    );
    const totalVideos = themes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'video').length,
        0
    );
    const totalMedia = totalPhotos + totalVideos;

    const activeThemes = themes.filter((t) => t.enabled && t.items.length > 0);
    const activePhotos = activeThemes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'image' && !hiddenSet.has(i.key)).length,
        0
    );
    const activeVideos = activeThemes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'video' && !hiddenSet.has(i.key)).length,
        0
    );
    const activeTotalMedia = activePhotos + activeVideos;

    const hasBeamerTuningChanged =
        settings.safeAreaPct !== 0 ||
        settings.brightnessPct !== 100 ||
        settings.contrastPct !== 100;

    const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const delta = e.key === 'ArrowRight' ? 1 : -1;
            const nextTab = TABS[(currentIdx + delta + TABS.length) % TABS.length];
            onTabChange(nextTab.id);
            tabRefs.current[nextTab.id]?.focus();
        }
    };

    const handleDropZoneDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!e.dataTransfer.types.includes('Files')) return;
        setIsDraggingFiles(true);
    };

    const handleDropZoneDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDraggingFiles(false);
    };

    const handleDropZoneDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        if (e.dataTransfer.items.length > 0 || e.dataTransfer.files.length > 0) {
            onFolderDropped(e.dataTransfer);
        }
    };

    const handleThemeDragStart = (index: number, e: DragEvent<HTMLDivElement>) => {
        setDraggedThemeIdx(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
    };

    const handleThemeDragOver = (index: number, e: DragEvent<HTMLDivElement>) => {
        if (draggedThemeIdx === null) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverThemeIdx !== index) {
            setDragOverThemeIdx(index);
        }
    };

    const handleThemeDrop = (index: number, e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (draggedThemeIdx !== null && draggedThemeIdx !== index) {
            onMoveTheme(draggedThemeIdx, index);
        }
        setDraggedThemeIdx(null);
        setDragOverThemeIdx(null);
    };

    const handleThemeDragEnd = () => {
        setDraggedThemeIdx(null);
        setDragOverThemeIdx(null);
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-heading"
            className="fixed inset-0 bg-black/82 backdrop-blur-md z-50 flex items-center justify-center p-4 md:p-6"
        >
            <div className="w-[min(100%,1000px)] h-[min(90vh,780px)] bg-[#141416] border border-[#2a2a30] rounded-2xl shadow-[0_32px_90px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden">
                {/* Header */}
                <header className="px-6 pt-5 pb-3.5 flex items-center justify-between gap-4 shrink-0">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h1
                                id="setup-heading"
                                className="font-display text-2xl font-bold tracking-tight text-white"
                            >
                                SnapShow
                            </h1>
                            <a
                                href="https://github.com/C14r/snap-show"
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Quellcode auf GitHub öffnen"
                                className="inline-flex items-center gap-1 text-xs text-[#7c7c86] hover:text-[#f97316] transition-colors whitespace-nowrap"
                            >
                                <GithubLogo size={13} weight="duotone" className="shrink-0" />
                                <span>© 2026 C14r</span>
                            </a>
                        </div>
                        <p className="text-sm text-[#a1a1aa] mt-0.5">
                            <span className="text-[#d4d4dc] font-medium">100 % lokal auf deinem Gerät</span> – es wird nichts hochgeladen. Fotos, Videos und Musik direkt als Präsentation abspielen.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <PWAInstallButton />
                        {isStarted && (
                            <button
                                type="button"
                                onClick={onClose}
                                title="Schließen (Esc)"
                                aria-label="Einstellungen schließen"
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#d4d4dc] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                            >
                                <X size={20} weight="duotone" />
                            </button>
                        )}
                    </div>
                </header>

                {/* Horizontal Tab Bar */}
                <div
                    role="tablist"
                    aria-label="Einstellungsbereiche"
                    className="px-6 border-b border-[#2a2a30] flex items-center gap-6 overflow-x-auto overflow-y-hidden no-scrollbar shrink-0"
                >
                    {TABS.map((tab, idx) => {
                        const isSelected = activeTab === tab.id;
                        const TabIcon = tab.Icon;
                        return (
                            <button
                                key={tab.id}
                                ref={(el) => {
                                    tabRefs.current[tab.id] = el;
                                }}
                                id={`tab-${tab.id}`}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                aria-controls={`panel-${tab.id}`}
                                tabIndex={isSelected ? 0 : -1}
                                onClick={() => onTabChange(tab.id)}
                                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                                className={`relative py-3 text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer ${
                                    isSelected
                                        ? 'text-white'
                                        : 'text-[#8e8e98] hover:text-[#e4e4e7]'
                                }`}
                            >
                                <TabIcon
                                    size={17}
                                    weight="duotone"
                                    className={isSelected ? 'text-[#f97316]' : 'text-current opacity-80'}
                                />
                                <span>{tab.label}</span>
                                {isSelected && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#f97316]"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Active Tab Panel */}
                <div
                    id={`panel-${activeTab}`}
                    role="tabpanel"
                    aria-labelledby={`tab-${activeTab}`}
                    className="setup-scroll flex-1 overflow-y-auto p-6"
                >
                    {/* TAB 1: MEDIEN */}
                    {activeTab === 'media' && (
                        <div className="flex flex-col gap-5">
                        <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Ordner &amp; Themen</h3>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <span className="text-xs text-[#a1a1aa] tabular-nums">
                                        {totalMedia > 0
                                            ? `${themes.length} ${themes.length === 1 ? 'Thema' : 'Themen'} · ${formatMediaCount(totalPhotos, totalVideos)}`
                                            : 'Kein Ordner gewählt'}
                                    </span>
                                    {activeTotalMedia > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => onOpenOverview()}
                                            title="Folienübersicht öffnen, um Bilder zu sortieren oder als Favorit zu markieren"
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-xs font-medium text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                        >
                                            <SquaresFour size={14} weight="duotone" className="text-[#f97316]" />
                                            <span>Folienübersicht</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div
                                onDragOver={handleDropZoneDragOver}
                                onDragLeave={handleDropZoneDragLeave}
                                onDrop={handleDropZoneDrop}
                                className={`rounded-xl p-5 border border-dashed transition-colors flex flex-col gap-4 ${
                                    isDraggingFiles
                                        ? 'border-[#f97316] bg-[#f97316]/10'
                                        : 'border-[#3c3c46] bg-[#0f0f12]'
                                }`}
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-11 h-11 rounded-lg bg-[#1b1b20] border border-[#2a2a30] flex items-center justify-center text-[#f97316] shrink-0">
                                        <CloudArrowUp size={22} weight="duotone" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-sm font-medium text-[#f4f4f5] truncate">
                                            {isDraggingFiles
                                                ? 'Ordner oder ZIP-Datei jetzt loslassen …'
                                                : totalMedia > 0
                                                    ? `Geladen: „${rootFolderName}“`
                                                    : 'Hauptordner oder ZIP-Show hierher ziehen'}
                                        </div>
                                        <div className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                                            Unterordner werden als Kapitel erkannt. Musik im Hauptordner oder in musik/. Enthaltene <span className="font-mono text-[#c4c4cc]">snapshow.json</span> wird automatisch geladen.
                                        </div>
                                        {(folderConfigStatus || hasWritableFolder) && (
                                            <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                                                {folderConfigStatus === 'loaded' && (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#fb923c]">
                                                        <FileCode size={14} weight="duotone" className="shrink-0" />
                                                        snapshow.json automatisch übernommen
                                                    </span>
                                                )}
                                                {folderConfigStatus === 'saved' && (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4ade80]">
                                                        <FileCode size={14} weight="duotone" className="shrink-0" />
                                                        snapshow.json im Ordner gespeichert
                                                    </span>
                                                )}
                                                {folderConfigStatus === 'error' && (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#f87171]">
                                                        <FileCode size={14} weight="duotone" className="shrink-0" />
                                                        snapshow.json gefunden, aber ungültig
                                                    </span>
                                                )}
                                                {hasWritableFolder && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onExportFolderConfig(themes.length > 0)}
                                                        title="Aktuelle Einstellungen und Kapitel direkt als snapshow.json in den Ordner speichern"
                                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f4f4f5] hover:text-[#fb923c] underline underline-offset-2 decoration-[#3c3c46] hover:decoration-[#f97316] transition-colors cursor-pointer"
                                                    >
                                                        <FloppyDisk size={14} weight="duotone" className="shrink-0 text-[#f97316]" />
                                                        snapshow.json speichern
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <input
                                    ref={folderInputRef}
                                    type="file"
                                    multiple
                                    className="hidden"
                                    {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                                    onChange={(e) => {
                                        if (e.target.files && e.target.files.length > 0) {
                                            onFolderFilesSelected(e.target.files);
                                        }
                                        e.target.value = '';
                                    }}
                                />
                                <input
                                    ref={zipInputRef}
                                    type="file"
                                    accept=".zip,application/zip"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) onZipFileSelected(file);
                                        e.target.value = '';
                                    }}
                                />
                                <div className="flex items-center gap-2 flex-wrap pt-3.5 border-t border-[#222228]">
                                    <button
                                        type="button"
                                        disabled={zipProgress !== null}
                                        onClick={() => folderInputRef.current?.click()}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <FolderOpen size={17} weight="duotone" />
                                        Ordner wählen
                                    </button>
                                    <button
                                        type="button"
                                        disabled={zipProgress !== null}
                                        onClick={() => zipInputRef.current?.click()}
                                        title="Eine komplette Show als .zip-Datei lokal öffnen"
                                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <FileArchive size={16} weight="duotone" className="text-[#f97316]" />
                                        ZIP öffnen
                                    </button>
                                    {supportsDirectoryPicker && (
                                        <button
                                            type="button"
                                            disabled={zipProgress !== null}
                                            onClick={onOpenWritableFolder}
                                            title="In Chrome/Edge mit Schreibzugriff öffnen, um snapshow.json direkt im Ordner zu speichern"
                                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#f97316]/45 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                        >
                                            <FloppyDisk size={16} weight="duotone" className="text-[#f97316]" />
                                            Mit Schreibzugriff
                                        </button>
                                    )}
                                    {supportsDirectoryPicker && lastSavedFolderName && (
                                        <button
                                            type="button"
                                            disabled={zipProgress !== null}
                                            onClick={onReopenLastFolder}
                                            title={`Zuletzt geöffneten Ordner „${lastSavedFolderName}“ wieder laden`}
                                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[260px] sm:ml-auto"
                                        >
                                            <ClockCounterClockwise size={16} weight="duotone" className="text-[#f97316] shrink-0" />
                                            <span className="truncate">Zuletzt: {lastSavedFolderName}</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {zipProgress && zipProgress.mode === 'import' && (
                                <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg px-4 py-3 flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="font-medium text-[#e4e4e7]">ZIP-Show wird lokal entpackt …</span>
                                        <span className="text-[#a1a1aa] tabular-nums">
                                            {zipProgress.done} / {zipProgress.total}
                                        </span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[#1b1b20] overflow-hidden">
                                        <div
                                            className="h-full bg-[#f97316] transition-[width] duration-150"
                                            style={{
                                                width: `${Math.min(100, Math.round((zipProgress.done / Math.max(1, zipProgress.total)) * 100))}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}

                            <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                <span>Nummerierungs-Präfixe automatisch entfernen (z. B. „01_“, „02-“)</span>
                                <input
                                    type="checkbox"
                                    checked={settings.stripPrefix}
                                    onChange={(e) => onToggleStripPrefix(e.target.checked)}
                                    className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                />
                            </label>

                            {themes.length > 0 ? (
                                <div className="divide-y divide-[#2a2a30] border-t border-[#2a2a30] max-h-[380px] overflow-y-auto setup-scroll pr-1">
                                    {themes.map((theme, idx) => {
                                        const pCount = theme.items.filter((i) => i.type === 'image').length;
                                        const vCount = theme.items.filter((i) => i.type === 'video').length;
                                        const isDragTarget =
                                            dragOverThemeIdx === idx && draggedThemeIdx !== null && draggedThemeIdx !== idx;

                                        return (
                                            <div
                                                key={theme.id}
                                                draggable
                                                onDragStart={(e) => handleThemeDragStart(idx, e)}
                                                onDragOver={(e) => handleThemeDragOver(idx, e)}
                                                onDrop={(e) => handleThemeDrop(idx, e)}
                                                onDragEnd={handleThemeDragEnd}
                                                className={`grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-2.5 py-2.5 px-1 transition-colors ${
                                                    draggedThemeIdx === idx ? 'opacity-45' : ''
                                                } ${isDragTarget ? 'bg-[#f97316]/12 border-t-2 border-t-[#f97316]' : ''}`}
                                            >
                                                <span
                                                    title="Zum Umsortieren ziehen"
                                                    aria-hidden="true"
                                                    className="text-[#6f6f78] hover:text-[#d4d4dc] cursor-grab active:cursor-grabbing p-1"
                                                >
                                                    <DotsSixVertical size={16} weight="duotone" />
                                                </span>

                                                <input
                                                    type="checkbox"
                                                    checked={theme.enabled}
                                                    onChange={(e) => onToggleThemeEnabled(theme.id, e.target.checked)}
                                                    aria-label={`Thema ${theme.customTitle} aktivieren`}
                                                    className="w-[17px] h-[17px] accent-[#f97316] cursor-pointer"
                                                />

                                                <input
                                                    type="text"
                                                    value={theme.customTitle}
                                                    title={`Originalordner: ${theme.rawName}`}
                                                    onChange={(e) => onRenameTheme(theme.id, e.target.value)}
                                                    className="w-full min-w-0 bg-transparent hover:bg-[#0f0f12] focus:bg-[#0f0f12] border border-transparent focus:border-[#f97316] rounded-md px-2 py-1 text-sm text-[#f4f4f5] transition-colors"
                                                />

                                                <span className="text-xs text-[#8e8e98] tabular-nums whitespace-nowrap pr-1">
                                                    {formatMediaCount(pCount, vCount)}
                                                </span>

                                                <div className="flex items-center gap-0.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        disabled={!theme.enabled || pCount + vCount === 0}
                                                        onClick={() => onOpenOverview(theme.id)}
                                                        aria-label={`Bilder in ${theme.customTitle} sortieren`}
                                                        title={
                                                            theme.enabled
                                                                ? 'Bilder dieses Kapitels in der Übersicht sortieren'
                                                                : 'Kapitel ist deaktiviert'
                                                        }
                                                        className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-[#fb923c] hover:bg-[#f97316]/12 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer mr-0.5"
                                                    >
                                                        <SquaresFour size={15} weight="duotone" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={idx === 0}
                                                        onClick={() => onMoveTheme(idx, idx - 1)}
                                                        aria-label={`Thema ${theme.customTitle} nach oben`}
                                                        title="Nach oben"
                                                        className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                                    >
                                                        <ArrowUp size={15} weight="duotone" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={idx === themes.length - 1}
                                                        onClick={() => onMoveTheme(idx, idx + 1)}
                                                        aria-label={`Thema ${theme.customTitle} nach unten`}
                                                        title="Nach unten"
                                                        className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                                    >
                                                        <ArrowDown size={15} weight="duotone" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-sm text-[#7c7c86] py-2">
                                    Noch keine Medien geladen. Ziehe oben einen Hauptordner oder eine ZIP-Show hinein. Alle Details zur Ordnerstruktur findest du im Tab „Anleitung“.
                                </p>
                            )}

                            {hiddenMediaEntries.length > 0 && (
                                <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-[#d4d4dc] tabular-nums">
                                            Ausgeblendete Medien ({hiddenMediaEntries.length})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={onUnhideAllMedia}
                                            className="text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer"
                                        >
                                            Alle wieder einblenden
                                        </button>
                                    </div>
                                    <div className="divide-y divide-[#2a2a30] bg-[#0f0f12] border border-[#2a2a30] rounded-lg max-h-32 overflow-y-auto setup-scroll">
                                        {hiddenMediaEntries.map((entry) => (
                                            <div
                                                key={entry.key}
                                                className="px-3 py-1.5 flex items-center justify-between gap-3 text-xs"
                                            >
                                                <span className="truncate text-[#c8c8d0]">
                                                    <span className="text-[#7c7c86]">{entry.themeTitle} / </span>
                                                    {entry.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => onUnhideMediaKey(entry.key)}
                                                    className="text-[#fb923c] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                                                >
                                                    Einblenden
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </section>

                        <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                                        Speichern &amp; Teilen
                                    </h3>
                                    <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                                        Ganze Show verlustfrei als ZIP-Paket weitergeben (inkl. Musik, ausgeblendeter Medien &amp; <span className="font-mono text-[#c4c4cc]">snapshow.json</span>) oder nur die <span className="font-mono text-[#c4c4cc]">snapshow.json</span> speichern &amp; laden.
                                    </p>
                                </div>
                                <input
                                    ref={configInputRef}
                                    type="file"
                                    accept="application/json,.json"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) onImportFolderConfigFile(file);
                                        e.target.value = '';
                                    }}
                                />
                                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    <button
                                        type="button"
                                        disabled={totalMedia === 0 || zipProgress !== null}
                                        onClick={onExportZip}
                                        title="Alle geladenen Fotos, Videos (auch ausgeblendete), Musik und snapshow.json verlustfrei als .zip packen"
                                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#f97316]/50 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <FileArchive size={16} weight="duotone" className="text-[#f97316]" />
                                        Als ZIP exportieren
                                    </button>
                                    <button
                                        type="button"
                                        disabled={zipProgress !== null}
                                        onClick={() => onExportFolderConfig(themes.length > 0)}
                                        title={
                                            hasWritableFolder
                                                ? 'snapshow.json direkt im Ordner speichern'
                                                : 'snapshow.json herunterladen, um sie in deinen Ordner zu legen'
                                        }
                                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <FloppyDisk size={15} weight="duotone" className="text-[#f97316]" />
                                        snapshow.json speichern
                                    </button>
                                    <button
                                        type="button"
                                        disabled={zipProgress !== null}
                                        onClick={() => configInputRef.current?.click()}
                                        title="Eine vorhandene snapshow.json laden und auf den aktuellen Ordner anwenden"
                                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <UploadSimple size={15} weight="duotone" />
                                        snapshow.json laden
                                    </button>
                                </div>
                            </div>

                            {zipProgress && zipProgress.mode === 'export' && (
                                <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg px-4 py-3 flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="font-medium text-[#e4e4e7]">
                                            ZIP-Paket wird verlustfrei erstellt …
                                        </span>
                                        <span className="text-[#a1a1aa] tabular-nums">
                                            {zipProgress.done} / {zipProgress.total}
                                        </span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[#1b1b20] overflow-hidden">
                                        <div
                                            className="h-full bg-[#f97316] transition-[width] duration-150"
                                            style={{
                                                width: `${Math.min(100, Math.round((zipProgress.done / Math.max(1, zipProgress.total)) * 100))}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </section>
                        </div>
                    )}

                    {/* TAB 2: FOLIEN & DESIGN */}
                    {activeTab === 'design' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                            <DesignPresetsPanel
                                settings={settings}
                                onSelectTitlePreset={onSelectTitlePreset}
                                onUpdateTitleFont={(font) => onUpdateSettings({ titleFont: font })}
                                onToggleShowSlideCategory={(enabled) =>
                                    onUpdateSettings({ showSlideCategory: enabled })
                                }
                                onUpdateActiveTitleColors={onUpdateActiveTitleColors}
                                onResetActiveTitleColors={onResetActiveTitleColors}
                                onSelectMediaPreset={onSelectMediaPreset}
                            />
                            {/* Left column: Intro, Chapters, Outro */}
                            <div className="flex flex-col gap-5">
                                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Intro-Folie (Start)</h3>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Intro-Folie vor dem ersten Thema anzeigen</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.introEnabled}
                                            onChange={(e) => onUpdateSettings({ introEnabled: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-intro-title" className="text-xs font-medium text-[#a1a1aa]">
                                            Haupttitel
                                        </label>
                                        <input
                                            id="opt-intro-title"
                                            type="text"
                                            value={settings.introTitle}
                                            placeholder="z. B. Sommerurlaub 2026"
                                            onChange={(e) => onUpdateSettings({ introTitle: e.target.value })}
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-intro-subtitle" className="text-xs font-medium text-[#a1a1aa]">
                                            Untertitel (optional)
                                        </label>
                                        <input
                                            id="opt-intro-subtitle"
                                            type="text"
                                            value={settings.introSubtitle}
                                            placeholder="z. B. Unsere schönsten Momente"
                                            onChange={(e) => onUpdateSettings({ introSubtitle: e.target.value })}
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-intro-duration" className="font-medium text-[#a1a1aa]">
                                                Anzeigedauer Intro
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {formatSeconds(settings.introDuration)}
                                            </span>
                                        </div>
                                        <input
                                            id="opt-intro-duration"
                                            type="range"
                                            min={2}
                                            max={15}
                                            step={0.5}
                                            value={settings.introDuration}
                                            onChange={(e) =>
                                                onUpdateSettings({ introDuration: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                </section>

                                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Outro-Folie &amp; Ablauf</h3>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Abschlussfolie am Ende anzeigen</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.outroEnabled}
                                            onChange={(e) => onUpdateSettings({ outroEnabled: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-outro-title" className="text-xs font-medium text-[#a1a1aa]">
                                            Titel Ende
                                        </label>
                                        <input
                                            id="opt-outro-title"
                                            type="text"
                                            value={settings.outroTitle}
                                            placeholder="z. B. Vielen Dank!"
                                            onChange={(e) => onUpdateSettings({ outroTitle: e.target.value })}
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-outro-subtitle" className="text-xs font-medium text-[#a1a1aa]">
                                            Untertitel (optional)
                                        </label>
                                        <input
                                            id="opt-outro-subtitle"
                                            type="text"
                                            value={settings.outroSubtitle}
                                            placeholder="z. B. Schön, dass ihr dabei wart"
                                            onChange={(e) => onUpdateSettings({ outroSubtitle: e.target.value })}
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-outro-duration" className="font-medium text-[#a1a1aa]">
                                                Anzeigedauer Outro
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {formatSeconds(settings.outroDuration)}
                                            </span>
                                        </div>
                                        <input
                                            id="opt-outro-duration"
                                            type="range"
                                            min={2}
                                            max={15}
                                            step={0.5}
                                            value={settings.outroDuration}
                                            onChange={(e) =>
                                                onUpdateSettings({ outroDuration: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7] pt-2 border-t border-[#2a2a30]">
                                        <span>Präsentation endlos wiederholen</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.showLoop}
                                            onChange={(e) => onUpdateSettings({ showLoop: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    {!settings.showLoop && (
                                        <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                            <span>Sanft ausblenden am Ende (Bild &amp; Musik)</span>
                                            <input
                                                type="checkbox"
                                                checked={settings.fadeOutOnEnd}
                                                onChange={(e) =>
                                                    onUpdateSettings({ fadeOutOnEnd: e.target.checked })
                                                }
                                                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                            />
                                        </label>
                                    )}
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Einlass-Modus (Startbild pausiert mit Musik)</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.standbyMode}
                                            onChange={(e) => onUpdateSettings({ standbyMode: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    <div className="flex flex-col gap-1.5 pt-2 border-t border-[#2a2a30]">
                                        <label htmlFor="opt-media-sort" className="text-xs font-medium text-[#a1a1aa]">
                                            Sortierung innerhalb der Kapitel
                                        </label>
                                        <select
                                            id="opt-media-sort"
                                            value={settings.mediaSort}
                                            onChange={(e) =>
                                                onUpdateSettings({ mediaSort: e.target.value as MediaSortMode })
                                            }
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                        >
                                            <option value="name">Dateiname (natürlich, 1, 2, 10)</option>
                                            <option value="date">Aufnahmedatum (EXIF, sonst Datei)</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-slide-shuffle" className="text-xs font-medium text-[#a1a1aa]">
                                            Zufallswiedergabe für Folien
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <select
                                                id="opt-slide-shuffle"
                                                value={settings.slideShuffle}
                                                onChange={(e) =>
                                                    onUpdateSettings({ slideShuffle: e.target.value as SlideShuffleMode })
                                                }
                                                className="flex-1 min-w-0 bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                            >
                                                <option value="off">Aus (normale Reihenfolge)</option>
                                                <option value="theme">Innerhalb jedes Kapitels mischen</option>
                                                <option value="all">Alle Medien komplett mischen</option>
                                            </select>
                                            {settings.slideShuffle !== 'off' && (
                                                <button
                                                    type="button"
                                                    onClick={onReshuffleSlides}
                                                    title="Reihenfolge neu mischen"
                                                    aria-label="Reihenfolge neu mischen"
                                                    className="h-[38px] px-3 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] inline-flex items-center justify-center shrink-0 cursor-pointer"
                                                >
                                                    <Shuffle size={16} weight="duotone" className="text-[#f97316]" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </section>
                            </div>

                            {/* Right column: Chapters & Transitions/Display */}
                            <div className="flex flex-col gap-5">
                                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Kapitel-Titelfolien</h3>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Trennfolie vor jedem Thema anzeigen</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.titleEnabled}
                                            onChange={(e) => onUpdateSettings({ titleEnabled: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-title-duration" className="font-medium text-[#a1a1aa]">
                                                Anzeigedauer Titelfolie
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {formatSeconds(settings.titleDuration)}
                                            </span>
                                        </div>
                                        <input
                                            id="opt-title-duration"
                                            type="range"
                                            min={2}
                                            max={10}
                                            step={0.5}
                                            value={settings.titleDuration}
                                            onChange={(e) =>
                                                onUpdateSettings({ titleDuration: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Foto- &amp; Video-Zähler anzeigen</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.titleCount}
                                            onChange={(e) => onUpdateSettings({ titleCount: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                </section>

                                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                                        Übergänge &amp; Darstellung
                                    </h3>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-slide-duration" className="font-medium text-[#a1a1aa]">
                                                Anzeigedauer pro Bild
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {formatSeconds(settings.slideDuration)}
                                            </span>
                                        </div>
                                        <input
                                            id="opt-slide-duration"
                                            type="range"
                                            min={2}
                                            max={20}
                                            step={0.5}
                                            value={settings.slideDuration}
                                            onChange={(e) =>
                                                onUpdateSettings({ slideDuration: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-trans-duration" className="font-medium text-[#a1a1aa]">
                                                Übergangsdauer
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {formatSeconds(settings.transDuration)}
                                            </span>
                                        </div>
                                        <input
                                            id="opt-trans-duration"
                                            type="range"
                                            min={0.2}
                                            max={3}
                                            step={0.1}
                                            value={settings.transDuration}
                                            onChange={(e) =>
                                                onUpdateSettings({ transDuration: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-trans-style" className="text-xs font-medium text-[#a1a1aa]">
                                            Übergangs-Stil
                                        </label>
                                        <select
                                            id="opt-trans-style"
                                            value={settings.transStyle}
                                            onChange={(e) =>
                                                onUpdateSettings({ transStyle: e.target.value as TransitionStyle })
                                            }
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                        >
                                            <option value="crossfade">Sanftes Überblenden (Crossfade)</option>
                                            <option value="zoom">Zoom-Fade</option>
                                            <option value="slide">Seitliches Einschieben (Slide)</option>
                                            <option value="cut">Harter Schnitt</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-portrait-mode" className="text-xs font-medium text-[#a1a1aa]">
                                            Hochkant-Darstellung
                                        </label>
                                        <select
                                            id="opt-portrait-mode"
                                            value={settings.portraitMode}
                                            onChange={(e) =>
                                                onUpdateSettings({ portraitMode: e.target.value as PortraitMode })
                                            }
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                        >
                                            <option value="blur">Weichgezeichnetes eigenes Bild im Hintergrund</option>
                                            <option value="black">Schwarzer Rand</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col gap-1.5 pt-2 border-t border-[#2a2a30]">
                                        <label htmlFor="opt-caption-mode" className="text-xs font-medium text-[#a1a1aa]">
                                            Dateinamen / Untertitel einblenden
                                        </label>
                                        <select
                                            id="opt-caption-mode"
                                            value={settings.captionMode}
                                            onChange={(e) =>
                                                onUpdateSettings({ captionMode: e.target.value as CaptionMode })
                                            }
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                        >
                                            <option value="off">Aus (ruhige Leinwand)</option>
                                            <option value="filename">Nur Dateiname unten links</option>
                                            <option value="chapter_filename">Kapitel &amp; Dateiname unten links</option>
                                        </select>
                                    </div>
                                    {settings.captionMode !== 'off' && (
                                        <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                            <span>Nummern-Präfix aus Dateinamen entfernen</span>
                                            <input
                                                type="checkbox"
                                                checked={settings.captionStripPrefix}
                                                onChange={(e) =>
                                                    onUpdateSettings({ captionStripPrefix: e.target.checked })
                                                }
                                                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                            />
                                        </label>
                                    )}
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>EXIF-Aufnahmedatum einblenden (JPEG)</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.showExifDate}
                                            onChange={(e) => onUpdateSettings({ showExifDate: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                        <span>Ken-Burns-Effekt (ruhiges Zoomen)</span>
                                        <input
                                            type="checkbox"
                                            checked={settings.kenBurns}
                                            onChange={(e) => onUpdateSettings({ kenBurns: e.target.checked })}
                                            className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                        />
                                    </label>
                                </section>

                                <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                                            Beamer-Feintuning
                                        </h3>
                                        {hasBeamerTuningChanged && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onUpdateSettings({
                                                        safeAreaPct: 0,
                                                        brightnessPct: 100,
                                                        contrastPct: 100,
                                                    })
                                                }
                                                className="text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer"
                                            >
                                                Zurücksetzen
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-safe-area" className="font-medium text-[#a1a1aa]">
                                                Randabstand (Overscan-Schutz)
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {settings.safeAreaPct} %
                                            </span>
                                        </div>
                                        <input
                                            id="opt-safe-area"
                                            type="range"
                                            min={0}
                                            max={8}
                                            step={0.5}
                                            value={settings.safeAreaPct}
                                            onChange={(e) =>
                                                onUpdateSettings({ safeAreaPct: parseFloat(e.target.value) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-brightness" className="font-medium text-[#a1a1aa]">
                                                Helligkeit
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {settings.brightnessPct} %
                                            </span>
                                        </div>
                                        <input
                                            id="opt-brightness"
                                            type="range"
                                            min={70}
                                            max={140}
                                            step={1}
                                            value={settings.brightnessPct}
                                            onChange={(e) =>
                                                onUpdateSettings({ brightnessPct: parseInt(e.target.value, 10) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <label htmlFor="opt-contrast" className="font-medium text-[#a1a1aa]">
                                                Kontrast
                                            </label>
                                            <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                                {settings.contrastPct} %
                                            </span>
                                        </div>
                                        <input
                                            id="opt-contrast"
                                            type="range"
                                            min={70}
                                            max={140}
                                            step={1}
                                            value={settings.contrastPct}
                                            onChange={(e) =>
                                                onUpdateSettings({ contrastPct: parseInt(e.target.value, 10) })
                                            }
                                            className="w-full accent-[#f97316] cursor-pointer"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={onOpenTestPattern}
                                        className="mt-1 h-9 px-3 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-xs font-medium text-[#e4e4e7] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                    >
                                        <FrameCorners size={16} weight="duotone" className="text-[#f97316]" />
                                        <span>Beamer-Testbild anzeigen</span>
                                    </button>
                                </section>
                            </div>
                        </div>
                    )}

                    {/* TAB 3: TON & VIDEO */}
                    {activeTab === 'audio' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Musik &amp; Audio</h3>
                                    <span className="text-xs text-[#a1a1aa] tabular-nums">
                                        {audioFiles.length} Titel
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <label htmlFor="opt-volume" className="font-medium text-[#a1a1aa]">
                                            Lautstärke
                                        </label>
                                        <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                            {settings.volume} %
                                        </span>
                                    </div>
                                    <input
                                        id="opt-volume"
                                        type="range"
                                        min={0}
                                        max={100}
                                        step={1}
                                        value={settings.volume}
                                        onChange={(e) =>
                                            onUpdateSettings({ volume: parseInt(e.target.value, 10) })
                                        }
                                        className="w-full accent-[#f97316] cursor-pointer"
                                    />
                                </div>
                                <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                    <span>Zufallswiedergabe (Shuffle)</span>
                                    <input
                                        type="checkbox"
                                        checked={settings.audioShuffle}
                                        onChange={(e) => onUpdateSettings({ audioShuffle: e.target.checked })}
                                        className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                    />
                                </label>
                                <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                    <span>Playlist wiederholen (Loop)</span>
                                    <input
                                        type="checkbox"
                                        checked={settings.audioLoop}
                                        onChange={(e) => onUpdateSettings({ audioLoop: e.target.checked })}
                                        className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                    />
                                </label>
                                <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                    <span>Sanftes Ein- / Ausblenden (Fade)</span>
                                    <input
                                        type="checkbox"
                                        checked={settings.audioFade}
                                        onChange={(e) => onUpdateSettings({ audioFade: e.target.checked })}
                                        className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                    />
                                </label>
                                <p className="text-xs text-[#8e8e98] pt-2 border-t border-[#2a2a30] leading-relaxed">
                                    Lege Audiodateien direkt in den Hauptordner oder in einen Unterordner namens „musik“, „music“ oder „audio“.
                                </p>
                            </section>

                            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                                        Video-Wiedergabe &amp; Audio-Ducking
                                    </h3>
                                    <span className="text-xs text-[#a1a1aa] tabular-nums">
                                        {totalVideos} {totalVideos === 1 ? 'Video' : 'Videos'}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="opt-video-audio-mode" className="text-xs font-medium text-[#a1a1aa]">
                                        Ton bei Videos
                                    </label>
                                    <select
                                        id="opt-video-audio-mode"
                                        value={settings.videoAudioMode}
                                        onChange={(e) =>
                                            onUpdateSettings({ videoAudioMode: e.target.value as VideoAudioMode })
                                        }
                                        className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                    >
                                        <option value="duck">Originalton (Musik sanft leiser / Ducking)</option>
                                        <option value="pause">Originalton (Musik pausieren)</option>
                                        <option value="mute">Stumm abspielen (Musik läuft weiter)</option>
                                    </select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="opt-video-max-duration"
                                        className="text-xs font-medium text-[#a1a1aa]"
                                    >
                                        Maximale Abspieldauer pro Video
                                    </label>
                                    <select
                                        id="opt-video-max-duration"
                                        value={String(settings.videoMaxDuration)}
                                        onChange={(e) =>
                                            onUpdateSettings({
                                                videoMaxDuration: parseInt(e.target.value, 10) || 0,
                                            })
                                        }
                                        className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                    >
                                        <option value="0">Komplett abspielen</option>
                                        <option value="10">Maximal 10 Sekunden</option>
                                        <option value="15">Maximal 15 Sekunden</option>
                                        <option value="30">Maximal 30 Sekunden</option>
                                        <option value="60">Maximal 60 Sekunden</option>
                                    </select>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <label htmlFor="opt-duck-level" className="font-medium text-[#a1a1aa]">
                                            Musik-Pegel bei Ducking
                                        </label>
                                        <span className="font-semibold text-[#f4f4f5] tabular-nums">
                                            {settings.duckLevel} %
                                        </span>
                                    </div>
                                    <input
                                        id="opt-duck-level"
                                        type="range"
                                        min={5}
                                        max={40}
                                        step={1}
                                        value={settings.duckLevel}
                                        onChange={(e) =>
                                            onUpdateSettings({ duckLevel: parseInt(e.target.value, 10) })
                                        }
                                        className="w-full accent-[#f97316] cursor-pointer"
                                    />
                                </div>
                            </section>
                        </div>
                    )}

                    {/* TAB 4: STEUERUNG */}
                    {activeTab === 'control' && (
                        <div className="flex flex-col gap-5">
                            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                                    Beamer-Komfort &amp; Steuerung
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                                    <div className="flex flex-col gap-3.5">
                                        <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                            <span>Bildschirm wach halten (kein Standby)</span>
                                            <input
                                                type="checkbox"
                                                checked={settings.wakeLockEnabled}
                                                onChange={(e) =>
                                                    onUpdateSettings({ wakeLockEnabled: e.target.checked })
                                                }
                                                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                            />
                                        </label>
                                        <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                            <span>Klick links / rechts auf Bühne blättert</span>
                                            <input
                                                type="checkbox"
                                                checked={settings.stageClickNav}
                                                onChange={(e) =>
                                                    onUpdateSettings({ stageClickNav: e.target.checked })
                                                }
                                                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                            />
                                        </label>
                                        <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7]">
                                            <span>
                                                Auto-Save für <span className="font-mono text-xs text-[#c4c4cc]">snapshow.json</span>{' '}
                                                <span className="text-xs text-[#8e8e98]">(bei Schreibzugriff)</span>
                                            </span>
                                            <input
                                                type="checkbox"
                                                checked={settings.autoSaveFolderConfig}
                                                onChange={(e) =>
                                                    onUpdateSettings({ autoSaveFolderConfig: e.target.checked })
                                                }
                                                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                                            />
                                        </label>
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="opt-presenter-mode" className="text-xs font-medium text-[#a1a1aa]">
                                            Bild↑ / Bild↓ Tasten (Funk-Presenter)
                                        </label>
                                        <select
                                            id="opt-presenter-mode"
                                            value={settings.presenterKeyMode}
                                            onChange={(e) =>
                                                onUpdateSettings({ presenterKeyMode: e.target.value as PresenterKeyMode })
                                            }
                                            className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer"
                                        >
                                            <option value="slide">Nächstes / vorheriges Medium (Presenter-Standard)</option>
                                            <option value="theme">Nächstes / vorheriges Kapitel</option>
                                        </select>
                                    </div>
                                </div>
                            </section>
                        </div>
                    )}

                    {/* TAB 5: ANLEITUNG */}
                    {activeTab === 'help' && <HelpTabContent />}
                </div>

                {/* Persistent Footer across all 5 tabs */}
                <footer className="px-6 py-4 border-t border-[#2a2a30] bg-[#111113] flex items-center justify-between gap-4 flex-wrap shrink-0">
                    <span className="text-sm text-[#a1a1aa] tabular-nums">
                        {activeTotalMedia === 0
                            ? themes.length > 0
                                ? 'Mindestens ein Thema mit Fotos oder Videos aktivieren.'
                                : 'Wähle im Tab „Medien“ einen Hauptordner aus.'
                            : `${activeThemes.length} ${activeThemes.length === 1 ? 'Thema' : 'Themen'} · ${formatMediaCount(activePhotos, activeVideos)}${
                                    estimatedDurationSec > 0
                                        ? ` · ${formatDurationEstimate(estimatedDurationSec)}`
                                        : ''
                                }`}
                    </span>

                    <div className="flex items-center gap-2.5 shrink-0">
                        {isStarted && (
                            <button
                                type="button"
                                disabled={activeTotalMedia === 0}
                                onClick={() => onStartOrApply('restart')}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <ArrowCounterClockwise size={17} weight="duotone" />
                                Neu starten
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={activeTotalMedia === 0}
                            onClick={() => onStartOrApply(isStarted ? 'apply' : 'start')}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <Play size={17} weight="duotone" />
                            {isStarted ? 'Änderungen übernehmen' : 'Präsentation starten'}
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
}
