import { DragEvent, useRef, useState } from 'react';
import {
    ArrowDownIcon,
    ArrowUpIcon,
    ClockCounterClockwiseIcon,
    CloudArrowUpIcon,
    DotsSixVerticalIcon,
    FileArchiveIcon,
    FileCodeIcon,
    FloppyDiskIcon,
    FolderOpenIcon,
    SquaresFourIcon,
    UploadSimpleIcon,
} from '@phosphor-icons/react';
import { MediaCheckController } from '@/hooks/useMediaCheck';
import { formatMediaCountForLang, formatTopicCountForLang, useI18n } from '@/i18n';
import { PlayerSettings, ThemeGroup, ZipProgress } from '@/types/player';
import { ProgressBar, ToggleRow } from '@/components/ui/FormControls';
import { MediaCheckSection } from '@/components/setup/MediaCheckSection';

interface HiddenMediaEntry {
    key: string;
    name: string;
    themeTitle: string;
}

interface MediaTabProps {
    rootFolderName: string;
    folderConfigStatus: 'loaded' | 'saved' | 'error' | null;
    supportsDirectoryPicker: boolean;
    hasWritableFolder: boolean;
    lastSavedFolderName: string | null;
    themes: ThemeGroup[];
    totalPhotos: number;
    totalVideos: number;
    totalMedia: number;
    activeTotalMedia: number;
    hiddenMediaEntries: HiddenMediaEntry[];
    settings: PlayerSettings;
    zipProgress: ZipProgress | null;
    mediaCheck: MediaCheckController;
    onFolderFilesSelected: (files: FileList) => void;
    onZipFileSelected: (file: File) => void;
    onOpenWritableFolder: () => void;
    onReopenLastFolder: () => void;
    onFolderDropped: (dataTransfer: DataTransfer) => void;
    onToggleStripPrefix: (checked: boolean) => void;
    onToggleThemeEnabled: (id: string, enabled: boolean) => void;
    onRenameTheme: (id: string, customTitle: string) => void;
    onMoveTheme: (fromIndex: number, toIndex: number) => void;
    onUnhideMediaKey: (key: string) => void;
    onUnhideAllMedia: () => void;
    onOpenOverview: (chapterId?: string) => void;
    onExportZip: () => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
    onImportFolderConfigFile: (file: File) => void;
}

export function MediaTab({
    rootFolderName,
    folderConfigStatus,
    supportsDirectoryPicker,
    hasWritableFolder,
    lastSavedFolderName,
    themes,
    totalPhotos,
    totalVideos,
    totalMedia,
    activeTotalMedia,
    hiddenMediaEntries,
    settings,
    zipProgress,
    mediaCheck,
    onFolderFilesSelected,
    onZipFileSelected,
    onOpenWritableFolder,
    onReopenLastFolder,
    onFolderDropped,
    onToggleStripPrefix,
    onToggleThemeEnabled,
    onRenameTheme,
    onMoveTheme,
    onUnhideMediaKey,
    onUnhideAllMedia,
    onOpenOverview,
    onExportZip,
    onExportFolderConfig,
    onImportFolderConfigFile,
}: MediaTabProps) {
    const { lang, m, fmt } = useI18n();
    const folderInputRef = useRef<HTMLInputElement | null>(null);
    const zipInputRef = useRef<HTMLInputElement | null>(null);
    const configInputRef = useRef<HTMLInputElement | null>(null);

    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [draggedThemeIdx, setDraggedThemeIdx] = useState<number | null>(null);
    const [dragOverThemeIdx, setDragOverThemeIdx] = useState<number | null>(null);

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
        <div className="flex flex-col gap-5">
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                        {m.media.sectionTitle}
                    </h3>
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs text-[#a1a1aa] tabular-nums">
                            {totalMedia > 0
                                ? `${formatTopicCountForLang(themes.length, lang)} · ${formatMediaCountForLang(totalPhotos, totalVideos, lang)}`
                                : m.media.noFolder}
                        </span>
                        {activeTotalMedia > 0 && (
                            <button
                                type="button"
                                onClick={() => onOpenOverview()}
                                title={m.media.overviewTitle}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] hover:border-[#3c3c46] text-xs font-medium text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <SquaresFourIcon size={14} weight="duotone" className="text-[#f97316]" />
                                <span>{m.media.overviewButton}</span>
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
                            <CloudArrowUpIcon size={22} weight="duotone" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-[#f4f4f5] truncate">
                                {isDraggingFiles
                                    ? m.media.dropActive
                                    : totalMedia > 0
                                        ? fmt(m.media.dropLoaded, { name: rootFolderName })
                                        : m.media.dropIdle}
                            </div>
                            <div className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                                {m.media.dropHintBefore}
                                <span className="font-mono text-[#c4c4cc]">snapshow.json</span>
                                {m.media.dropHintAfter}
                            </div>
                            {(folderConfigStatus || hasWritableFolder) && (
                                <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                                    {folderConfigStatus === 'loaded' && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#fb923c]">
                                            <FileCodeIcon size={14} weight="duotone" className="shrink-0" />
                                            {m.media.configLoaded}
                                        </span>
                                    )}
                                    {folderConfigStatus === 'saved' && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4ade80]">
                                            <FileCodeIcon size={14} weight="duotone" className="shrink-0" />
                                            {m.media.configSaved}
                                        </span>
                                    )}
                                    {folderConfigStatus === 'error' && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#f87171]">
                                            <FileCodeIcon size={14} weight="duotone" className="shrink-0" />
                                            {m.media.configError}
                                        </span>
                                    )}
                                    {hasWritableFolder && (
                                        <>
                                            {settings.autoSaveFolderConfig && (
                                                <span className="text-xs text-[#4ade80]">
                                                    {m.media.autoSaveActive}
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => onExportFolderConfig(themes.length > 0)}
                                                title={m.media.saveSettingsDirectTitle}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f4f4f5] hover:text-[#fb923c] underline underline-offset-2 decoration-[#3c3c46] hover:decoration-[#f97316] transition-colors cursor-pointer"
                                            >
                                                <FloppyDiskIcon size={14} weight="duotone" className="shrink-0 text-[#f97316]" />
                                                {m.media.saveSettings}
                                            </button>
                                        </>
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
                            <FolderOpenIcon size={17} weight="duotone" />
                            {m.media.chooseFolder}
                        </button>
                        <button
                            type="button"
                            disabled={zipProgress !== null}
                            onClick={() => zipInputRef.current?.click()}
                            title={m.media.openZipTitle}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <FileArchiveIcon size={16} weight="duotone" className="text-[#f97316]" />
                            {m.media.openZip}
                        </button>
                        {supportsDirectoryPicker && (
                            <button
                                type="button"
                                disabled={zipProgress !== null}
                                onClick={onOpenWritableFolder}
                                title={m.media.openWritableTitle}
                                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#f97316]/45 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <FloppyDiskIcon size={16} weight="duotone" className="text-[#f97316]" />
                                {m.media.openWritable}
                            </button>
                        )}
                        {supportsDirectoryPicker && lastSavedFolderName && (
                            <button
                                type="button"
                                disabled={zipProgress !== null}
                                onClick={onReopenLastFolder}
                                title={fmt(m.media.lastFolderTitle, { name: lastSavedFolderName })}
                                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#18181c] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[260px] sm:ml-auto"
                            >
                                <ClockCounterClockwiseIcon size={16} weight="duotone" className="text-[#f97316] shrink-0" />
                                <span className="truncate">
                                    {fmt(m.media.lastFolder, { name: lastSavedFolderName })}
                                </span>
                            </button>
                        )}
                    </div>
                </div>

                {zipProgress && zipProgress.mode === 'import' && (
                    <ProgressBar
                        label={m.media.zipImportProgress}
                        done={zipProgress.done}
                        total={zipProgress.total}
                    />
                )}

                <ToggleRow
                    label={m.media.stripPrefix}
                    checked={settings.stripPrefix}
                    onChange={onToggleStripPrefix}
                />

                {themes.length > 0 ? (
                    <div className="divide-y divide-[#2a2a30] border-t border-[#2a2a30] max-h-[380px] overflow-y-auto setup-scroll pr-1">
                        {themes.map((theme, idx) => {
                            const pCount = theme.items.filter((i) => i.type === 'image').length;
                            const vCount = theme.items.filter((i) => i.type === 'video').length;
                            const isDragTarget =
                                dragOverThemeIdx === idx &&
                                draggedThemeIdx !== null &&
                                draggedThemeIdx !== idx;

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
                                        title={m.media.dragReorderTitle}
                                        aria-hidden="true"
                                        className="text-[#6f6f78] hover:text-[#d4d4dc] cursor-grab active:cursor-grabbing p-1"
                                    >
                                        <DotsSixVerticalIcon size={16} weight="duotone" />
                                    </span>

                                    <input
                                        type="checkbox"
                                        checked={theme.enabled}
                                        onChange={(e) => onToggleThemeEnabled(theme.id, e.target.checked)}
                                        aria-label={fmt(m.media.enableThemeAria, { name: theme.customTitle })}
                                        className="w-[17px] h-[17px] accent-[#f97316] cursor-pointer"
                                    />

                                    <input
                                        type="text"
                                        value={theme.customTitle}
                                        title={fmt(m.media.originalFolderTitle, { name: theme.rawName })}
                                        onChange={(e) => onRenameTheme(theme.id, e.target.value)}
                                        className="w-full min-w-0 bg-transparent hover:bg-[#0f0f12] focus:bg-[#0f0f12] border border-transparent focus:border-[#f97316] rounded-md px-2 py-1 text-sm text-[#f4f4f5] transition-colors"
                                    />

                                    <span className="text-xs text-[#8e8e98] tabular-nums whitespace-nowrap pr-1">
                                        {formatMediaCountForLang(pCount, vCount, lang)}
                                    </span>

                                    <div className="flex items-center gap-0.5 shrink-0">
                                        <button
                                            type="button"
                                            disabled={!theme.enabled || pCount + vCount === 0}
                                            onClick={() => onOpenOverview(theme.id)}
                                            aria-label={fmt(m.media.sortChapterAria, { name: theme.customTitle })}
                                            title={
                                                theme.enabled
                                                    ? m.media.sortChapterTitle
                                                    : m.media.chapterDisabledTitle
                                            }
                                            className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-[#fb923c] hover:bg-[#f97316]/12 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer mr-0.5"
                                        >
                                            <SquaresFourIcon size={15} weight="duotone" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => onMoveTheme(idx, idx - 1)}
                                            aria-label={fmt(m.media.moveUpAria, { name: theme.customTitle })}
                                            title={m.media.moveUpTitle}
                                            className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <ArrowUpIcon size={15} weight="duotone" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === themes.length - 1}
                                            onClick={() => onMoveTheme(idx, idx + 1)}
                                            aria-label={fmt(m.media.moveDownAria, { name: theme.customTitle })}
                                            title={m.media.moveDownTitle}
                                            className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <ArrowDownIcon size={15} weight="duotone" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-sm text-[#7c7c86] py-2">{m.media.emptyHint}</p>
                )}

                {hiddenMediaEntries.length > 0 && (
                    <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#d4d4dc] tabular-nums">
                                {fmt(m.media.hiddenTitle, { count: hiddenMediaEntries.length })}
                            </span>
                            <button
                                type="button"
                                onClick={onUnhideAllMedia}
                                className="text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer"
                            >
                                {m.media.unhideAll}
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
                                        {m.media.unhideOne}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </section>

            <MediaCheckSection mediaCheck={mediaCheck} />

            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                            {m.media.shareTitle}
                        </h3>
                        <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                            {m.media.shareDescPart1}
                            <span className="font-mono text-[#c4c4cc]">snapshow.json</span>
                            {m.media.shareDescPart2}
                            <span className="font-mono text-[#c4c4cc]">snapshow.json</span>
                            {m.media.shareDescPart3}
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
                            title={m.media.exportZipTitle}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#f97316]/50 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <FileArchiveIcon size={16} weight="duotone" className="text-[#f97316]" />
                            {m.media.exportZip}
                        </button>
                        <button
                            type="button"
                            disabled={zipProgress !== null}
                            onClick={() => onExportFolderConfig(themes.length > 0)}
                            title={
                                hasWritableFolder
                                    ? m.media.saveSettingsDirectTitle
                                    : m.media.downloadSettingsTitle
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <FloppyDiskIcon size={15} weight="duotone" className="text-[#f97316]" />
                            {m.media.saveSettings}
                        </button>
                        <button
                            type="button"
                            disabled={zipProgress !== null}
                            onClick={() => configInputRef.current?.click()}
                            title={m.media.loadSettingsTitle}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <UploadSimpleIcon size={15} weight="duotone" />
                            {m.media.loadSettings}
                        </button>
                    </div>
                </div>

                {zipProgress && zipProgress.mode === 'export' && (
                    <ProgressBar
                        label={m.media.zipExportProgress}
                        done={zipProgress.done}
                        total={zipProgress.total}
                    />
                )}
            </section>
        </div>
    );
}
