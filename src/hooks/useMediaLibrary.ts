import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    DEFAULT_GENERAL_TITLES,
    DEFAULT_SELECTED_FILES_LABELS,
    Lang,
    formatExifTimestampForLang,
    formatTopicCountForLang,
    getMessages,
    isSelectedFilesLabel,
} from '@/i18n';
import {
    AudioTrack,
    GeoCoords,
    MediaRotation,
    PlayerSettings,
    ThemeGroup,
    ZipProgress,
} from '@/types/player';
import { useFolderConfigSync } from '@/hooks/useFolderConfigSync';
import {
    StoredFolderHandle,
    loadLastDirectoryHandle,
    saveLastDirectoryHandle,
} from '@/utils/folderHandleStore';
import {
    FileSystemDirectoryHandleLike,
    isDirectoryPickerSupported,
    openFolderWithPicker,
    readFolderFromHandle,
} from '@/utils/fileSystemAccess';
import { cleanFolderTitle, moveArrayItem, triggerBlobDownload } from '@/utils/fileUtils';
import {
    ParsedMediaLibrary,
    parseDataTransfer,
    parseFileList,
} from '@/utils/mediaLoader';
import { startMediaMetadataProbing } from '@/utils/mediaProbe';
import {
    NotesImportMode,
    NotesParseResult,
    parseNotesMarkdown,
} from '@/utils/notesMarkdown';
import { parseFolderConfigFile } from '@/utils/storage';
import { clearThumbCache, startIdleThumbPrewarm } from '@/utils/thumbCache';
import { buildShowZipBlob, readZipToLibrary } from '@/utils/zipShow';

interface UseMediaLibraryOptions {
    settings: PlayerSettings;
    settingsRef: RefObject<PlayerSettings>;
    commitSettings: (
        updater: Partial<PlayerSettings> | ((prev: PlayerSettings) => PlayerSettings)
    ) => void;
    langRef: RefObject<Lang>;
    fmt: (template: string, params?: Record<string, string | number>) => string;
    showToast: (msg: string) => void;
    onAudioTracksLoaded: (tracks: AudioTrack[]) => void;
    onLibraryReset: () => void;
}

export function useMediaLibrary({
    settings,
    settingsRef,
    commitSettings,
    langRef,
    fmt,
    showToast,
    onAudioTracksLoaded,
    onLibraryReset,
}: UseMediaLibraryOptions) {
    const supportsDirectoryPicker = useMemo(() => isDirectoryPickerSupported(), []);

    const [rootFolderName, setRootFolderName] = useState<string>('');
    const [hasWritableFolder, setHasWritableFolder] = useState<boolean>(false);
    const [lastSavedFolder, setLastSavedFolder] = useState<StoredFolderHandle | null>(null);
    const [zipProgress, setZipProgress] = useState<ZipProgress | null>(null);

    const [themes, setThemes] = useState<ThemeGroup[]>([]);
    const [hiddenMediaKeys, setHiddenMediaKeys] = useState<string[]>([]);
    const [favoriteMediaKeys, setFavoriteMediaKeys] = useState<string[]>([]);
    const [mediaRotations, setMediaRotations] = useState<Record<string, MediaRotation>>({});
    const [chapterMediaOrders, setChapterMediaOrders] = useState<Record<string, string[]>>({});
    const [presenterNotes, setPresenterNotes] = useState<Record<string, string>>({});
    const [mediaCaptions, setMediaCaptions] = useState<Record<string, string>>({});
    const [audioFiles, setAudioFiles] = useState<AudioTrack[]>([]);
    const [videoDurations, setVideoDurations] = useState<Record<string, number>>({});
    const [audioDurations, setAudioDurations] = useState<Record<string, number>>({});
    const [mediaDates, setMediaDates] = useState<Record<string, string>>({});
    const [mediaCoords, setMediaCoords] = useState<Record<string, GeoCoords>>({});

    const mediaTimestampsRef = useRef<Record<string, number>>({});
    const mediaCoordsRef = useRef<Record<string, GeoCoords>>({});
    const blobUrlsRef = useRef<string[]>([]);
    const directoryHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
    const probeRunIdRef = useRef<number>(0);
    const zipBusyRef = useRef<boolean>(false);

    const themesRef = useRef(themes);
    const hiddenMediaKeysRef = useRef(hiddenMediaKeys);
    const favoriteMediaKeysRef = useRef(favoriteMediaKeys);
    const chapterMediaOrdersRef = useRef(chapterMediaOrders);
    const presenterNotesRef = useRef(presenterNotes);
    const mediaCaptionsRef = useRef(mediaCaptions);

    themesRef.current = themes;
    hiddenMediaKeysRef.current = hiddenMediaKeys;
    favoriteMediaKeysRef.current = favoriteMediaKeys;
    chapterMediaOrdersRef.current = chapterMediaOrders;
    presenterNotesRef.current = presenterNotes;
    mediaCaptionsRef.current = mediaCaptions;

    const hiddenKeySet = useMemo(() => new Set(hiddenMediaKeys), [hiddenMediaKeys]);
    const favoriteKeySet = useMemo(() => new Set(favoriteMediaKeys), [favoriteMediaKeys]);
    const mainAudioFiles = useMemo(
        () => audioFiles.filter((track) => !track.themeId),
        [audioFiles]
    );
    const chapterAudioCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const track of audioFiles) {
            if (track.themeId) {
                counts[track.themeId] = (counts[track.themeId] ?? 0) + 1;
            }
        }
        return counts;
    }, [audioFiles]);
    const totalAudioDurationSec = useMemo(
        () =>
            mainAudioFiles.reduce((sum, track) => {
                const dur = audioDurations[track.relativePath || track.name] ?? 0;
                return sum + (dur > 0 ? dur : 0);
            }, 0),
        [mainAudioFiles, audioDurations]
    );

    const configSync = useFolderConfigSync({
        settings,
        settingsRef,
        commitSettings,
        langRef,
        showToast,
        rootFolderName,
        hasWritableFolder,
        setHasWritableFolder,
        directoryHandleRef,
        themes,
        themesRef,
        setThemes,
        hiddenMediaKeys,
        hiddenMediaKeysRef,
        setHiddenMediaKeys,
        favoriteMediaKeys,
        favoriteMediaKeysRef,
        setFavoriteMediaKeys,
        mediaRotations,
        setMediaRotations,
        chapterMediaOrders,
        chapterMediaOrdersRef,
        setChapterMediaOrders,
        presenterNotes,
        presenterNotesRef,
        setPresenterNotes,
        mediaCaptions,
        mediaCaptionsRef,
        setMediaCaptions,
    });
    const { setFolderConfigStatus, skipNextAutoSaveRef, applyParsedFolderConfig } = configSync;

    const revokeAllBlobs = useCallback(() => {
        clearThumbCache();
        blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        blobUrlsRef.current = [];
    }, []);

    useEffect(() => {
        const handleBeforeUnload = () => revokeAllBlobs();
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            revokeAllBlobs();
        };
    }, [revokeAllBlobs]);

    useEffect(() => {
        if (!supportsDirectoryPicker) return;
        let cancelled = false;
        loadLastDirectoryHandle().then((stored) => {
            if (!cancelled && stored) {
                setLastSavedFolder(stored);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [supportsDirectoryPicker]);

    const applyParsedLibrary = useCallback(
        (parsed: ParsedMediaLibrary, sourceLabel: 'ordner' | 'zip' = 'ordner') => {
            onLibraryReset();
            revokeAllBlobs();

            skipNextAutoSaveRef.current = true;
            blobUrlsRef.current = parsed.blobUrls;
            setRootFolderName(parsed.rootFolderName);
            setFolderConfigStatus(null);
            setThemes(parsed.themes);
            themesRef.current = parsed.themes;
            setHiddenMediaKeys([]);
            hiddenMediaKeysRef.current = [];
            setFavoriteMediaKeys([]);
            favoriteMediaKeysRef.current = [];
            setMediaRotations({});
            setChapterMediaOrders({});
            chapterMediaOrdersRef.current = {};
            setPresenterNotes({});
            presenterNotesRef.current = {};
            setMediaCaptions({});
            mediaCaptionsRef.current = {};
            setAudioFiles(parsed.audioFiles);
            setVideoDurations({});
            setAudioDurations({});
            setMediaDates({});
            setMediaCoords({});
            mediaTimestampsRef.current = {};
            mediaCoordsRef.current = {};
            onAudioTracksLoaded(parsed.audioFiles);

            const runId = probeRunIdRef.current + 1;
            probeRunIdRef.current = runId;

            const totalMedia = parsed.themes.reduce((sum, t) => sum + t.items.length, 0);
            const folderTitle =
                parsed.rootFolderName && !isSelectedFilesLabel(parsed.rootFolderName)
                    ? cleanFolderTitle(parsed.rootFolderName, settingsRef.current.stripPrefix)
                    : '';

            if (folderTitle) {
                commitSettings({ introTitle: folderTitle });
            }

            if (parsed.notesFile) {
                parsed.notesFile
                    .text()
                    .then((text) => {
                        if (probeRunIdRef.current !== runId) return;
                        const result = parseNotesMarkdown(text, parsed.themes);
                        if (result.matchedCount > 0) {
                            setPresenterNotes(result.notes);
                            presenterNotesRef.current = result.notes;
                        }
                    })
                    .catch(() => {});
            }

            if (parsed.configFile) {
                parseFolderConfigFile(parsed.configFile)
                    .then((config) => {
                        if (probeRunIdRef.current !== runId) return;
                        applyParsedFolderConfig(config, {
                            rootFolderNameForTitle: parsed.rootFolderName,
                        });
                        const t = getMessages(langRef.current).toasts;
                        showToast(
                            totalMedia > 0
                                ? sourceLabel === 'zip'
                                    ? fmt(t.zipWithConfigLoaded, { name: parsed.rootFolderName })
                                    : fmt(t.folderWithConfigLoaded, { name: parsed.rootFolderName })
                                : t.configLoadedNoMedia
                        );
                    })
                    .catch(() => {
                        if (probeRunIdRef.current !== runId) return;
                        setFolderConfigStatus('error');
                        showToast(getMessages(langRef.current).toasts.configReadError);
                    });
            } else if (totalMedia === 0) {
                showToast(getMessages(langRef.current).toasts.noSupportedMedia);
            } else {
                const activeLang = langRef.current;
                const t = getMessages(activeLang).toasts;
                showToast(
                    sourceLabel === 'zip'
                        ? fmt(t.zipLoaded, {
                              name: parsed.rootFolderName,
                              count: formatTopicCountForLang(parsed.themes.length, activeLang),
                          })
                        : fmt(t.folderLoaded, { name: parsed.rootFolderName })
                );
            }

            const orderedImages = [
                ...parsed.themes.filter((t) => t.enabled),
                ...parsed.themes.filter((t) => !t.enabled),
            ].flatMap((t) =>
                t.items
                    .filter((item) => item.type === 'image' && item.url)
                    .map((item) => ({ key: item.key, sourceUrl: item.url, file: item.file }))
            );
            if (orderedImages.length > 0) {
                startIdleThumbPrewarm(orderedImages);
            }

            startMediaMetadataProbing({
                themes: parsed.themes,
                audioFiles: parsed.audioFiles,
                runId,
                isStale: (id) => probeRunIdRef.current !== id,
                langRef,
                mediaTimestampsRef,
                onVideoDuration: (key, dur) =>
                    setVideoDurations((prev) => ({ ...prev, [key]: dur })),
                onAudioDuration: (key, dur) =>
                    setAudioDurations((prev) => ({ ...prev, [key]: dur })),
                onMediaDatesBatch: (batch) =>
                    setMediaDates((prev) => ({ ...prev, ...batch })),
                onMediaCoordsBatch: (batch) => {
                    Object.assign(mediaCoordsRef.current, batch);
                    setMediaCoords((prev) => ({ ...prev, ...batch }));
                },
            });
        },
        [
            applyParsedFolderConfig,
            commitSettings,
            fmt,
            langRef,
            onAudioTracksLoaded,
            onLibraryReset,
            revokeAllBlobs,
            setFolderConfigStatus,
            settingsRef,
            showToast,
            skipNextAutoSaveRef,
        ]
    );

    const handleFolderFilesSelected = useCallback(
        (files: FileList) => {
            directoryHandleRef.current = null;
            setHasWritableFolder(false);
            const parsed = parseFileList(files, settingsRef.current.stripPrefix, langRef.current);
            applyParsedLibrary(parsed, 'ordner');
        },
        [applyParsedLibrary, langRef, settingsRef]
    );

    const handleZipFileSelected = useCallback(
        async (file: File) => {
            if (zipBusyRef.current) return;
            zipBusyRef.current = true;
            setZipProgress({ mode: 'import', done: 0, total: 1 });
            try {
                const parsed = await readZipToLibrary(
                    file,
                    settingsRef.current.stripPrefix,
                    (progress) => setZipProgress(progress),
                    langRef.current
                );
                directoryHandleRef.current = null;
                setHasWritableFolder(false);
                applyParsedLibrary(parsed, 'zip');
            } catch (err) {
                const t = getMessages(langRef.current).toasts;
                showToast(
                    err instanceof Error && err.message === 'INVALID_ZIP'
                        ? t.zipInvalid
                        : t.zipLoadError
                );
            } finally {
                zipBusyRef.current = false;
                setZipProgress(null);
            }
        },
        [applyParsedLibrary, langRef, settingsRef, showToast]
    );

    const handleOpenWritableFolder = useCallback(async () => {
        try {
            const result = await openFolderWithPicker(
                settingsRef.current.stripPrefix,
                langRef.current
            );
            if (!result) return;
            directoryHandleRef.current = result.directoryHandle;
            setHasWritableFolder(true);
            saveLastDirectoryHandle(result.directoryHandle, result.directoryHandle.name);
            setLastSavedFolder({
                name: result.directoryHandle.name,
                handle: result.directoryHandle,
                savedAt: new Date().toISOString(),
            });
            applyParsedLibrary(result.library);
        } catch (err) {
            const t = getMessages(langRef.current).toasts;
            showToast(
                err instanceof DOMException && err.name === 'SecurityError'
                    ? t.writableBlocked
                    : t.writableError
            );
        }
    }, [applyParsedLibrary, langRef, settingsRef, showToast]);

    const handleReopenLastFolder = useCallback(async () => {
        if (!lastSavedFolder) return;
        try {
            const { library, writable } = await readFolderFromHandle(
                lastSavedFolder.handle,
                settingsRef.current.stripPrefix,
                langRef.current
            );
            directoryHandleRef.current = lastSavedFolder.handle;
            setHasWritableFolder(writable);
            applyParsedLibrary(library);
            if (!writable) {
                window.setTimeout(() => {
                    showToast(getMessages(langRef.current).toasts.readOnlyReopen);
                }, 100);
            }
        } catch {
            showToast(getMessages(langRef.current).toasts.reopenError);
        }
    }, [applyParsedLibrary, langRef, lastSavedFolder, settingsRef, showToast]);

    const handleFolderDropped = useCallback(
        async (dataTransfer: DataTransfer) => {
            const droppedFiles = Array.from(dataTransfer.files || []);
            const firstEntry = dataTransfer.items?.[0] as
                | (DataTransferItem & {
                      webkitGetAsEntry?: () => { isDirectory: boolean; isFile: boolean } | null;
                  })
                | undefined;
            const entryInfo = firstEntry?.webkitGetAsEntry?.();
            if (
                droppedFiles.length === 1 &&
                (!entryInfo || entryInfo.isFile) &&
                /\.zip$/i.test(droppedFiles[0].name)
            ) {
                await handleZipFileSelected(droppedFiles[0]);
                return;
            }

            let handlePromise: Promise<FileSystemDirectoryHandleLike | null> | null = null;
            const firstItem =
                dataTransfer.items?.length === 1
                    ? (dataTransfer.items[0] as
                          | (DataTransferItem & {
                                getAsFileSystemHandle?: () => Promise<{ kind: string } | null>;
                            })
                          | undefined)
                    : undefined;
            if (firstItem && typeof firstItem.getAsFileSystemHandle === 'function') {
                handlePromise = firstItem
                    .getAsFileSystemHandle()
                    .then((h) =>
                        h && h.kind === 'directory' ? (h as FileSystemDirectoryHandleLike) : null
                    )
                    .catch(() => null);
            }

            const parsed = await parseDataTransfer(
                dataTransfer,
                settingsRef.current.stripPrefix,
                langRef.current
            );
            const droppedHandle = handlePromise ? await handlePromise : null;
            directoryHandleRef.current = droppedHandle;
            let droppedWritable = false;
            if (droppedHandle) {
                droppedWritable = droppedHandle.queryPermission
                    ? (await droppedHandle
                          .queryPermission({ mode: 'readwrite' })
                          .catch(() => 'denied')) === 'granted'
                    : true;
                saveLastDirectoryHandle(droppedHandle, droppedHandle.name);
                setLastSavedFolder({
                    name: droppedHandle.name,
                    handle: droppedHandle,
                    savedAt: new Date().toISOString(),
                });
            }
            setHasWritableFolder(droppedWritable);
            applyParsedLibrary(parsed, 'ordner');
        },
        [applyParsedLibrary, handleZipFileSelected, langRef, settingsRef]
    );

    const handleToggleStripPrefix = useCallback(
        (checked: boolean) => {
            commitSettings({ stripPrefix: checked });
            setThemes((prev) =>
                prev.map((theme) => ({
                    ...theme,
                    customTitle: cleanFolderTitle(theme.rawName, checked),
                }))
            );
        },
        [commitSettings]
    );

    const handleToggleThemeEnabled = useCallback((id: string, enabled: boolean) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, enabled } : t)));
    }, []);

    const handleRenameTheme = useCallback((id: string, customTitle: string) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, customTitle } : t)));
    }, []);

    const handleMoveTheme = useCallback((fromIndex: number, toIndex: number) => {
        setThemes((prev) => moveArrayItem(prev, fromIndex, toIndex));
    }, []);

    const handleUnhideMediaKey = useCallback((key: string) => {
        setHiddenMediaKeys((prev) => prev.filter((k) => k !== key));
    }, []);

    const handleUnhideAllMedia = useCallback(() => {
        setHiddenMediaKeys([]);
        showToast(getMessages(langRef.current).toasts.allMediaRestored);
    }, [langRef, showToast]);

    const handleRotateMediaKey = useCallback(
        (slideKey: string, delta: 90 | -90 = 90) => {
            setMediaRotations((prev) => {
                const current = prev[slideKey] ?? 0;
                const nextVal = ((((current + delta) % 360) + 360) % 360) as MediaRotation;
                const next = { ...prev };
                if (nextVal === 0) delete next[slideKey];
                else next[slideKey] = nextVal;
                const t = getMessages(langRef.current).toasts;
                showToast(nextVal === 0 ? t.rotationReset : fmt(t.rotated, { deg: nextVal }));
                return next;
            });
        },
        [fmt, langRef, showToast]
    );

    const handleSetPresenterNote = useCallback((slideKey: string, text: string) => {
        if (!slideKey) return;
        setPresenterNotes((prev) => {
            const next = { ...prev };
            if (text.trim().length === 0) {
                delete next[slideKey];
            } else {
                next[slideKey] = text;
            }
            presenterNotesRef.current = next;
            return next;
        });
    }, []);

    const handleSetMediaCaption = useCallback((slideKey: string, text: string) => {
        if (!slideKey) return;
        setMediaCaptions((prev) => {
            const next = { ...prev };
            const trimmed = text.trim();
            if (trimmed.length === 0) {
                delete next[slideKey];
            } else {
                next[slideKey] = trimmed;
            }
            mediaCaptionsRef.current = next;
            return next;
        });
    }, []);

    const handleImportNotesMarkdown = useCallback(
        (markdown: string, mode: NotesImportMode): NotesParseResult => {
            const result = parseNotesMarkdown(markdown, themesRef.current);
            setPresenterNotes((prev) => {
                const next = mode === 'replace' ? { ...result.notes } : { ...prev, ...result.notes };
                presenterNotesRef.current = next;
                return next;
            });
            const t = getMessages(langRef.current).toasts;
            if (result.matchedCount === 0) {
                showToast(t.notesImportNone);
            } else if (result.unmatched.length > 0) {
                showToast(
                    fmt(t.notesImportPartial, {
                        matched: result.matchedCount,
                        unmatched: result.unmatched.length,
                    })
                );
            } else {
                showToast(fmt(t.notesImported, { count: result.matchedCount }));
            }
            return result;
        },
        [fmt, langRef, showToast]
    );

    const handleImportNotesFile = useCallback(
        async (file: File, mode: NotesImportMode): Promise<NotesParseResult | null> => {
            try {
                const text = await file.text();
                return handleImportNotesMarkdown(text, mode);
            } catch {
                showToast(getMessages(langRef.current).toasts.notesReadError);
                return null;
            }
        },
        [handleImportNotesMarkdown, langRef, showToast]
    );

    const handleExportZip = useCallback(async () => {
        if (zipBusyRef.current) return;
        const totalMedia = themes.reduce((sum, t) => sum + t.items.length, 0);
        if (totalMedia === 0) {
            showToast(getMessages(langRef.current).toasts.noMediaToExport);
            return;
        }
        zipBusyRef.current = true;
        setZipProgress({ mode: 'export', done: 0, total: totalMedia + audioFiles.length + 1 });
        try {
            const result = await buildShowZipBlob({
                rootFolderName,
                themes,
                audioFiles,
                settings: { ...settingsRef.current },
                hiddenMediaKeys: [...hiddenMediaKeysRef.current],
                favoriteMediaKeys: [...favoriteMediaKeysRef.current],
                mediaRotations: { ...mediaRotations },
                chapterMediaOrders: { ...chapterMediaOrdersRef.current },
                presenterNotes: { ...presenterNotesRef.current },
                mediaCaptions: { ...mediaCaptionsRef.current },
                onProgress: (progress) => setZipProgress(progress),
            });
            triggerBlobDownload(result.blob, result.filename, 5000);
            showToast(
                fmt(getMessages(langRef.current).toasts.zipExported, { count: result.fileCount })
            );
        } catch {
            showToast(getMessages(langRef.current).toasts.zipExportError);
        } finally {
            zipBusyRef.current = false;
            setZipProgress(null);
        }
    }, [audioFiles, fmt, langRef, mediaRotations, rootFolderName, settingsRef, showToast, themes]);

    const syncLibraryForLanguage = useCallback(
        (lang: Lang) => {
            skipNextAutoSaveRef.current = true;
            const msgs = getMessages(lang);

            const prevThemes = themesRef.current;
            if (prevThemes.length > 0) {
                let themesChanged = false;
                const nextThemes = prevThemes.map((t) => {
                    if (t.id === '__Allgemein__') {
                        const nextRaw = DEFAULT_GENERAL_TITLES.has(t.rawName)
                            ? msgs.defaults.generalChapter
                            : t.rawName;
                        const nextCustom = DEFAULT_GENERAL_TITLES.has(t.customTitle)
                            ? msgs.defaults.generalChapter
                            : t.customTitle;
                        if (nextRaw !== t.rawName || nextCustom !== t.customTitle) {
                            themesChanged = true;
                            return { ...t, rawName: nextRaw, customTitle: nextCustom };
                        }
                    }
                    return t;
                });
                if (themesChanged) {
                    themesRef.current = nextThemes;
                    setThemes(nextThemes);
                }
            }

            setRootFolderName((prev) =>
                DEFAULT_SELECTED_FILES_LABELS.has(prev) ? msgs.defaults.selectedFiles : prev
            );

            const tsEntries = Object.entries(mediaTimestampsRef.current);
            if (tsEntries.length > 0) {
                const reformatted: Record<string, string> = {};
                for (const [key, ts] of tsEntries) {
                    reformatted[key] = formatExifTimestampForLang(ts, lang);
                }
                setMediaDates(reformatted);
            }
        },
        [skipNextAutoSaveRef]
    );

    return {
        supportsDirectoryPicker,
        rootFolderName,
        folderConfigStatus: configSync.folderConfigStatus,
        hasWritableFolder,
        lastSavedFolder,
        zipProgress,
        themes,
        hiddenMediaKeys,
        favoriteMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        presenterNotes,
        mediaCaptions,
        audioFiles,
        mainAudioFiles,
        chapterAudioCounts,
        videoDurations,
        audioDurations,
        totalAudioDurationSec,
        mediaDates,
        mediaCoords,
        hiddenKeySet,
        favoriteKeySet,
        mediaTimestampsRef,
        mediaCoordsRef,
        themesRef,
        hiddenMediaKeysRef,
        favoriteMediaKeysRef,
        chapterMediaOrdersRef,
        presenterNotesRef,
        mediaCaptionsRef,
        setHiddenMediaKeys,
        setFavoriteMediaKeys,
        setChapterMediaOrders,
        handleFolderFilesSelected,
        handleZipFileSelected,
        handleOpenWritableFolder,
        handleReopenLastFolder,
        handleFolderDropped,
        handleToggleStripPrefix,
        handleToggleThemeEnabled,
        handleRenameTheme,
        handleMoveTheme,
        handleUnhideMediaKey,
        handleUnhideAllMedia,
        handleRotateMediaKey,
        handleSetPresenterNote,
        handleSetMediaCaption,
        handleImportNotesMarkdown,
        handleImportNotesFile,
        handleExportNotes: configSync.handleExportNotes,
        handleExportZip,
        handleExportFolderConfig: configSync.handleExportFolderConfig,
        handleImportFolderConfigFile: configSync.handleImportFolderConfigFile,
        syncLibraryForLanguage,
    };
}
