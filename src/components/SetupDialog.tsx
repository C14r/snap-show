import { KeyboardEvent, memo, useRef } from 'react';
import {
    ArrowCounterClockwiseIcon,
    BookOpenIcon,
    GithubLogoIcon,
    ImagesIcon,
    MusicNotesIcon,
    PaletteIcon,
    PlayIcon,
    SlidersHorizontalIcon,
    SlideshowIcon,
    XIcon,
} from '@phosphor-icons/react';
import {
    formatDurationEstimateForLang,
    formatMediaCountForLang,
    formatTopicCountForLang,
    useI18n,
} from '@/i18n';
import {
    AudioTrack,
    MediaDesignPreset,
    PlayerSettings,
    ThemeGroup,
    TitleDesignPreset,
    ZipProgress,
} from '@/types/player';
import { NotesImportMode, NotesParseResult } from '@/utils/notesMarkdown';
import { HelpTabContent } from '@/components/HelpTabContent';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { MediaCheckController } from '@/hooks/useMediaCheck';
import { AudioTab } from '@/components/setup/AudioTab';
import { ControlTab } from '@/components/setup/ControlTab';
import { DesignTab } from '@/components/setup/DesignTab';
import { MediaTab } from '@/components/setup/MediaTab';
import { GpsDetectionStats, SlidesTab } from '@/components/setup/SlidesTab';
import { getActiveThemes } from '@/utils/sequenceBuilder';

export type SetupTab = 'media' | 'slides' | 'design' | 'audio' | 'control' | 'help';

const TABS: {
    id: SetupTab;
    Icon: React.ComponentType<{ size?: number; weight?: 'duotone'; className?: string }>;
}[] = [
    { id: 'media', Icon: ImagesIcon },
    { id: 'slides', Icon: SlideshowIcon },
    { id: 'design', Icon: PaletteIcon },
    { id: 'audio', Icon: MusicNotesIcon },
    { id: 'control', Icon: SlidersHorizontalIcon },
    { id: 'help', Icon: BookOpenIcon },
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
    chapterAudioCounts: Record<string, number>;
    totalAudioCount: number;
    totalAudioDurationSec: number;
    gpsStats: GpsDetectionStats;
    settings: PlayerSettings;
    zipProgress: ZipProgress | null;
    mediaCheck: MediaCheckController;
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
    notesCount: number;
    onExportNotes: () => void;
    onImportNotesFile: (file: File, mode: NotesImportMode) => Promise<NotesParseResult | null>;
    onFitDurationToMusic: () => void;
}

export const SetupDialog = memo(function SetupDialog({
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
    chapterAudioCounts,
    totalAudioCount,
    totalAudioDurationSec,
    gpsStats,
    settings,
    zipProgress,
    mediaCheck,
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
    notesCount,
    onExportNotes,
    onImportNotesFile,
    onFitDurationToMusic,
}: SetupDialogProps) {
    const { lang, setLang, m } = useI18n();
    const tabRefs = useRef<Record<SetupTab, HTMLButtonElement | null>>({
        media: null,
        slides: null,
        design: null,
        audio: null,
        control: null,
        help: null,
    });

    if (!open) return null;

    const hiddenSet = new Set(hiddenMediaKeys);

    const hiddenMediaEntries = themes.flatMap((t) =>
        t.items
            .filter((item) => hiddenSet.has(item.key))
            .map((item) => ({
                key: item.key,
                name: item.name,
                themeTitle: t.customTitle || t.rawName,
            }))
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

    const activeThemes = getActiveThemes(themes);
    const activePhotos = activeThemes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'image' && !hiddenSet.has(i.key)).length,
        0
    );
    const activeVideos = activeThemes.reduce(
        (sum, t) => sum + t.items.filter((i) => i.type === 'video' && !hiddenSet.has(i.key)).length,
        0
    );
    const activeTotalMedia = activePhotos + activeVideos;

    const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const delta = e.key === 'ArrowRight' ? 1 : -1;
            const nextTab = TABS[(currentIdx + delta + TABS.length) % TABS.length];
            onTabChange(nextTab.id);
            tabRefs.current[nextTab.id]?.focus();
        }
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
                                title={m.header.githubTitle}
                                className="inline-flex items-center gap-1 text-xs text-[#7c7c86] hover:text-[#f97316] transition-colors whitespace-nowrap"
                            >
                                <GithubLogoIcon size={13} weight="duotone" className="shrink-0" />
                                <span>© {new Date().getFullYear()} C14r</span>
                            </a>
                        </div>
                        <p className="text-sm text-[#a1a1aa] mt-0.5">
                            <span className="text-[#d4d4dc] font-medium">{m.header.taglineStrong}</span>
                            {m.header.taglineRest}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div
                            role="group"
                            aria-label={m.header.languageSwitchLabel}
                            className="inline-flex items-center rounded-lg bg-[#0f0f12] border border-[#2a2a30] p-0.5 shrink-0"
                        >
                            {(['de', 'en'] as const).map((code) => {
                                const active = lang === code;
                                return (
                                    <button
                                        key={code}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setLang(code)}
                                        className={`px-2 py-1 rounded-md text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                                            active
                                                ? 'bg-[#f97316] text-[#09090b]'
                                                : 'text-[#8e8e98] hover:text-[#f4f4f5]'
                                        }`}
                                    >
                                        {code.toUpperCase()}
                                    </button>
                                );
                            })}
                        </div>
                        <PWAInstallButton />
                        {isStarted && (
                            <button
                                type="button"
                                onClick={onClose}
                                title={m.header.closeTitle}
                                aria-label={m.header.closeAria}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#d4d4dc] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                            >
                                <XIcon size={20} weight="duotone" />
                            </button>
                        )}
                    </div>
                </header>

                {/* Horizontal Tab Bar */}
                <div
                    role="tablist"
                    aria-label={m.header.tabsAria}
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
                                <span>{m.tabs[tab.id]}</span>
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
                    {activeTab === 'media' && (
                        <MediaTab
                            rootFolderName={rootFolderName}
                            folderConfigStatus={folderConfigStatus}
                            supportsDirectoryPicker={supportsDirectoryPicker}
                            hasWritableFolder={hasWritableFolder}
                            lastSavedFolderName={lastSavedFolderName}
                            themes={themes}
                            chapterAudioCounts={chapterAudioCounts}
                            totalPhotos={totalPhotos}
                            totalVideos={totalVideos}
                            totalMedia={totalMedia}
                            activeTotalMedia={activeTotalMedia}
                            hiddenMediaEntries={hiddenMediaEntries}
                            settings={settings}
                            zipProgress={zipProgress}
                            mediaCheck={mediaCheck}
                            onFolderFilesSelected={onFolderFilesSelected}
                            onZipFileSelected={onZipFileSelected}
                            onOpenWritableFolder={onOpenWritableFolder}
                            onReopenLastFolder={onReopenLastFolder}
                            onFolderDropped={onFolderDropped}
                            onToggleStripPrefix={onToggleStripPrefix}
                            onToggleThemeEnabled={onToggleThemeEnabled}
                            onRenameTheme={onRenameTheme}
                            onMoveTheme={onMoveTheme}
                            onUnhideMediaKey={onUnhideMediaKey}
                            onUnhideAllMedia={onUnhideAllMedia}
                            onOpenOverview={onOpenOverview}
                            onExportZip={onExportZip}
                            onExportFolderConfig={onExportFolderConfig}
                            onImportFolderConfigFile={onImportFolderConfigFile}
                            notesCount={notesCount}
                            onExportNotes={onExportNotes}
                            onImportNotesFile={onImportNotesFile}
                        />
                    )}

                    {activeTab === 'slides' && (
                        <SlidesTab
                            settings={settings}
                            gpsStats={gpsStats}
                            onUpdateSettings={onUpdateSettings}
                            onReshuffleSlides={onReshuffleSlides}
                        />
                    )}

                    {activeTab === 'design' && (
                        <DesignTab
                            settings={settings}
                            onUpdateSettings={onUpdateSettings}
                            onSelectTitlePreset={onSelectTitlePreset}
                            onUpdateActiveTitleColors={onUpdateActiveTitleColors}
                            onResetActiveTitleColors={onResetActiveTitleColors}
                            onSelectMediaPreset={onSelectMediaPreset}
                        />
                    )}

                    {activeTab === 'audio' && (
                        <AudioTab
                            audioTrackCount={audioFiles.length}
                            chapterAudioTrackCount={Math.max(0, totalAudioCount - audioFiles.length)}
                            chapterAudioChapterCount={Object.keys(chapterAudioCounts).length}
                            totalAudioDurationSec={totalAudioDurationSec}
                            totalVideos={totalVideos}
                            settings={settings}
                            onUpdateSettings={onUpdateSettings}
                            onFitDurationToMusic={onFitDurationToMusic}
                        />
                    )}

                    {activeTab === 'control' && (
                        <ControlTab
                            settings={settings}
                            onUpdateSettings={onUpdateSettings}
                            onOpenTestPattern={onOpenTestPattern}
                        />
                    )}

                    {activeTab === 'help' && <HelpTabContent />}
                </div>

                {/* Persistent Footer across all 6 tabs */}
                <footer className="px-6 py-4 border-t border-[#2a2a30] bg-[#111113] flex items-center justify-between gap-4 flex-wrap shrink-0">
                    <span className="text-sm text-[#a1a1aa] tabular-nums">
                        {activeTotalMedia === 0
                            ? themes.length > 0
                                ? m.footer.enableOneChapter
                                : m.footer.selectFolderPrompt
                            : `${formatTopicCountForLang(activeThemes.length, lang)} · ${formatMediaCountForLang(activePhotos, activeVideos, lang)}${
                                    estimatedDurationSec > 0
                                        ? ` · ${formatDurationEstimateForLang(estimatedDurationSec, lang)}`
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
                                <ArrowCounterClockwiseIcon size={17} weight="duotone" />
                                {m.footer.restart}
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={activeTotalMedia === 0}
                            onClick={() => onStartOrApply(isStarted ? 'apply' : 'start')}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <PlayIcon size={17} weight="duotone" />
                            {isStarted ? m.footer.apply : m.footer.start}
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
});
