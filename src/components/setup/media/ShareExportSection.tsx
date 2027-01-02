import { useRef, useState } from 'react';
import {
    FileArchiveIcon,
    FileTextIcon,
    FloppyDiskIcon,
    UploadSimpleIcon,
} from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { ZipProgress } from '@/types/player';
import { NotesImportMode, NotesParseResult } from '@/utils/notesMarkdown';
import { ProgressBar } from '@/components/ui/FormControls';

interface ShareExportSectionProps {
    totalMedia: number;
    hasThemes: boolean;
    hasWritableFolder: boolean;
    notesCount: number;
    zipProgress: ZipProgress | null;
    onExportZip: () => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
    onImportFolderConfigFile: (file: File) => void;
    onExportNotes: () => void;
    onImportNotesFile: (file: File, mode: NotesImportMode) => Promise<NotesParseResult | null>;
}

export function ShareExportSection({
    totalMedia,
    hasThemes,
    hasWritableFolder,
    notesCount,
    zipProgress,
    onExportZip,
    onExportFolderConfig,
    onImportFolderConfigFile,
    onExportNotes,
    onImportNotesFile,
}: ShareExportSectionProps) {
    const { m, fmt } = useI18n();
    const configInputRef = useRef<HTMLInputElement | null>(null);
    const notesInputRef = useRef<HTMLInputElement | null>(null);
    const [pendingNotesFile, setPendingNotesFile] = useState<File | null>(null);
    const [lastImportReport, setLastImportReport] = useState<NotesParseResult | null>(null);
    const isBusy = zipProgress !== null;

    const handleConfirmNotesImport = async (mode: NotesImportMode) => {
        if (!pendingNotesFile) return;
        const file = pendingNotesFile;
        setPendingNotesFile(null);
        const result = await onImportNotesFile(file, mode);
        if (result) setLastImportReport(result);
    };

    return (
        <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
            <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">
                {m.media.shareTitle}
            </h3>

            {/* 1. Complete ZIP export */}
            <div className="flex flex-col gap-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="text-sm font-medium text-[#f4f4f5]">
                            {m.media.zipSectionTitle}
                        </div>
                        <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                            {m.media.zipSectionDesc}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            disabled={totalMedia === 0 || isBusy}
                            onClick={onExportZip}
                            title={m.media.exportZipTitle}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#f97316]/50 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <FileArchiveIcon
                                size={16}
                                weight="duotone"
                                className="text-[#f97316]"
                            />
                            {m.media.exportZip}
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
            </div>

            {/* 2. Settings save & load */}
            <div className="pt-3.5 border-t border-[#2a2a30] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                    <div className="text-sm font-medium text-[#f4f4f5]">
                        {m.media.settingsSectionTitle}
                    </div>
                    <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                        {m.media.settingsSectionDesc}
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
                        disabled={isBusy}
                        onClick={() => onExportFolderConfig(hasThemes)}
                        title={
                            hasWritableFolder
                                ? m.media.saveSettingsDirectTitle
                                : m.media.downloadSettingsTitle
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <FloppyDiskIcon size={15} weight="duotone" className="text-[#f97316]" />
                        {m.media.actionSave}
                    </button>
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => configInputRef.current?.click()}
                        title={m.media.loadSettingsTitle}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <UploadSimpleIcon size={15} weight="duotone" />
                        {m.media.actionLoad}
                    </button>
                </div>
            </div>

            {/* 3. Presenter notes save & load */}
            <div className="pt-3.5 border-t border-[#2a2a30] flex flex-col gap-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <div className="text-sm font-medium text-[#f4f4f5] flex items-center gap-2">
                            <span>{m.media.notesTitle}</span>
                            {notesCount > 0 && (
                                <span className="text-xs font-normal text-[#a1a1aa] tabular-nums">
                                    · {notesCount}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-[#8e8e98] mt-0.5 leading-relaxed">
                            {m.media.notesDesc}
                        </p>
                    </div>

                    <input
                        ref={notesInputRef}
                        type="file"
                        accept=".md,.markdown,text/markdown,text/plain"
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                                setLastImportReport(null);
                                if (notesCount > 0) {
                                    setPendingNotesFile(file);
                                } else {
                                    void onImportNotesFile(file, 'merge').then((res) => {
                                        if (res) setLastImportReport(res);
                                    });
                                }
                            }
                            e.target.value = '';
                        }}
                    />

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                            type="button"
                            disabled={notesCount === 0 || isBusy}
                            onClick={onExportNotes}
                            title={m.media.exportNotesTitle}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <FileTextIcon size={15} weight="duotone" className="text-[#f97316]" />
                            {m.media.actionSave}
                        </button>
                        <button
                            type="button"
                            disabled={totalMedia === 0 || isBusy}
                            onClick={() => notesInputRef.current?.click()}
                            title={m.media.importNotesTitle}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <UploadSimpleIcon size={15} weight="duotone" />
                            {m.media.actionLoad}
                        </button>
                    </div>
                </div>

                {pendingNotesFile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#0f0f12] border border-[#f97316]/40 text-xs">
                        <span className="text-[#e4e4e7] truncate">
                            {fmt(m.media.notesImportPrompt, { name: pendingNotesFile.name })}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => void handleConfirmNotesImport('merge')}
                                className="px-2.5 py-1.5 rounded-md bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] font-semibold cursor-pointer whitespace-nowrap"
                            >
                                {m.media.notesImportMerge}
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleConfirmNotesImport('replace')}
                                className="px-2.5 py-1.5 rounded-md bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] font-medium cursor-pointer whitespace-nowrap"
                            >
                                {m.media.notesImportReplace}
                            </button>
                            <button
                                type="button"
                                onClick={() => setPendingNotesFile(null)}
                                className="px-2 py-1.5 text-[#8e8e98] hover:text-white cursor-pointer whitespace-nowrap"
                            >
                                {m.common.cancel}
                            </button>
                        </div>
                    </div>
                )}

                {lastImportReport && (
                    <p className="text-xs text-[#a1a1aa] tabular-nums leading-relaxed">
                        {fmt(m.media.notesImportSummary, {
                            matched: lastImportReport.matchedCount,
                            unmatched: lastImportReport.unmatched.length,
                        })}
                        {lastImportReport.unmatched.length > 0 && (
                            <span className="text-[#7c7c86]">
                                {' '}
                                ({lastImportReport.unmatched.slice(0, 4).join(', ')}
                                {lastImportReport.unmatched.length > 4 ? ' …' : ''})
                            </span>
                        )}
                    </p>
                )}
            </div>
        </section>
    );
}
