import { useRef } from 'react';
import { FileArchiveIcon, FloppyDiskIcon, UploadSimpleIcon } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { ZipProgress } from '@/types/player';
import { ProgressBar } from '@/components/ui/FormControls';

interface ShareExportSectionProps {
    totalMedia: number;
    hasThemes: boolean;
    hasWritableFolder: boolean;
    zipProgress: ZipProgress | null;
    onExportZip: () => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
    onImportFolderConfigFile: (file: File) => void;
}

export function ShareExportSection({
    totalMedia,
    hasThemes,
    hasWritableFolder,
    zipProgress,
    onExportZip,
    onExportFolderConfig,
    onImportFolderConfigFile,
}: ShareExportSectionProps) {
    const { m } = useI18n();
    const configInputRef = useRef<HTMLInputElement | null>(null);
    const isBusy = zipProgress !== null;

    return (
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
                        disabled={totalMedia === 0 || isBusy}
                        onClick={onExportZip}
                        title={m.media.exportZipTitle}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#f97316]/50 text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <FileArchiveIcon size={16} weight="duotone" className="text-[#f97316]" />
                        {m.media.exportZip}
                    </button>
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
                        {m.media.saveSettings}
                    </button>
                    <button
                        type="button"
                        disabled={isBusy}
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
    );
}
