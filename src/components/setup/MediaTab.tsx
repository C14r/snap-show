import { SquaresFourIcon } from '@phosphor-icons/react';
import { MediaCheckController } from '@/hooks/useMediaCheck';
import { formatMediaCountForLang, formatTopicCountForLang, useI18n } from '@/i18n';
import { PlayerSettings, ThemeGroup, ZipProgress } from '@/types/player';
import { NotesImportMode, NotesParseResult } from '@/utils/notesMarkdown';
import { ProgressBar, ToggleRow } from '@/components/ui/FormControls';
import { MediaCheckSection } from '@/components/setup/MediaCheckSection';
import { HiddenMediaEntry, HiddenMediaList } from '@/components/setup/media/HiddenMediaList';
import { MediaSourceDropzone } from '@/components/setup/media/MediaSourceDropzone';
import { ShareExportSection } from '@/components/setup/media/ShareExportSection';
import { ThemeChapterList } from '@/components/setup/media/ThemeChapterList';

interface MediaTabProps {
    rootFolderName: string;
    folderConfigStatus: 'loaded' | 'saved' | 'error' | null;
    supportsDirectoryPicker: boolean;
    hasWritableFolder: boolean;
    lastSavedFolderName: string | null;
    themes: ThemeGroup[];
    chapterAudioCounts: Record<string, number>;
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
    notesCount: number;
    onExportNotes: () => void;
    onImportNotesFile: (file: File, mode: NotesImportMode) => Promise<NotesParseResult | null>;
}

export function MediaTab({
    rootFolderName,
    folderConfigStatus,
    supportsDirectoryPicker,
    hasWritableFolder,
    lastSavedFolderName,
    themes,
    chapterAudioCounts,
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
    notesCount,
    onExportNotes,
    onImportNotesFile,
}: MediaTabProps) {
    const { lang, m } = useI18n();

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

                <MediaSourceDropzone
                    rootFolderName={rootFolderName}
                    folderConfigStatus={folderConfigStatus}
                    supportsDirectoryPicker={supportsDirectoryPicker}
                    hasWritableFolder={hasWritableFolder}
                    lastSavedFolderName={lastSavedFolderName}
                    autoSaveFolderConfig={settings.autoSaveFolderConfig}
                    totalMedia={totalMedia}
                    hasThemes={themes.length > 0}
                    zipProgress={zipProgress}
                    onFolderFilesSelected={onFolderFilesSelected}
                    onZipFileSelected={onZipFileSelected}
                    onOpenWritableFolder={onOpenWritableFolder}
                    onReopenLastFolder={onReopenLastFolder}
                    onFolderDropped={onFolderDropped}
                    onExportFolderConfig={onExportFolderConfig}
                />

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

                <ThemeChapterList
                    themes={themes}
                    chapterAudioCounts={chapterAudioCounts}
                    onToggleThemeEnabled={onToggleThemeEnabled}
                    onRenameTheme={onRenameTheme}
                    onMoveTheme={onMoveTheme}
                    onOpenOverview={onOpenOverview}
                />

                <HiddenMediaList
                    entries={hiddenMediaEntries}
                    onUnhideMediaKey={onUnhideMediaKey}
                    onUnhideAllMedia={onUnhideAllMedia}
                />
            </section>

            <MediaCheckSection mediaCheck={mediaCheck} />

            <ShareExportSection
                totalMedia={totalMedia}
                hasThemes={themes.length > 0}
                hasWritableFolder={hasWritableFolder}
                notesCount={notesCount}
                zipProgress={zipProgress}
                onExportZip={onExportZip}
                onExportFolderConfig={onExportFolderConfig}
                onImportFolderConfigFile={onImportFolderConfigFile}
                onExportNotes={onExportNotes}
                onImportNotesFile={onImportNotesFile}
            />
        </div>
    );
}
