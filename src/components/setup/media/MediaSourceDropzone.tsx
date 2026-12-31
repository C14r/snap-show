import { DragEvent, useRef, useState } from 'react';
import {
    ClockCounterClockwiseIcon,
    CloudArrowUpIcon,
    FileArchiveIcon,
    FileCodeIcon,
    FloppyDiskIcon,
    FolderOpenIcon,
} from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { ZipProgress } from '@/types/player';

interface MediaSourceDropzoneProps {
    rootFolderName: string;
    folderConfigStatus: 'loaded' | 'saved' | 'error' | null;
    supportsDirectoryPicker: boolean;
    hasWritableFolder: boolean;
    lastSavedFolderName: string | null;
    autoSaveFolderConfig: boolean;
    totalMedia: number;
    hasThemes: boolean;
    zipProgress: ZipProgress | null;
    onFolderFilesSelected: (files: FileList) => void;
    onZipFileSelected: (file: File) => void;
    onOpenWritableFolder: () => void;
    onReopenLastFolder: () => void;
    onFolderDropped: (dataTransfer: DataTransfer) => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
}

export function MediaSourceDropzone({
    rootFolderName,
    folderConfigStatus,
    supportsDirectoryPicker,
    hasWritableFolder,
    lastSavedFolderName,
    autoSaveFolderConfig,
    totalMedia,
    hasThemes,
    zipProgress,
    onFolderFilesSelected,
    onZipFileSelected,
    onOpenWritableFolder,
    onReopenLastFolder,
    onFolderDropped,
    onExportFolderConfig,
}: MediaSourceDropzoneProps) {
    const { m, fmt } = useI18n();
    const folderInputRef = useRef<HTMLInputElement | null>(null);
    const zipInputRef = useRef<HTMLInputElement | null>(null);
    const [isDraggingFiles, setIsDraggingFiles] = useState(false);

    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!e.dataTransfer.types.includes('Files')) return;
        setIsDraggingFiles(true);
    };

    const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDraggingFiles(false);
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        if (e.dataTransfer.items.length > 0 || e.dataTransfer.files.length > 0) {
            onFolderDropped(e.dataTransfer);
        }
    };

    const isBusy = zipProgress !== null;

    return (
        <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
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
                                    {autoSaveFolderConfig && (
                                        <span className="text-xs text-[#4ade80]">
                                            {m.media.autoSaveActive}
                                        </span>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => onExportFolderConfig(hasThemes)}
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
                    disabled={isBusy}
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <FolderOpenIcon size={17} weight="duotone" />
                    {m.media.chooseFolder}
                </button>
                <button
                    type="button"
                    disabled={isBusy}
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
                        disabled={isBusy}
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
                        disabled={isBusy}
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
    );
}
