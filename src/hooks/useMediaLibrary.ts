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
    FOLDER_CONFIG_FILENAME,
    MediaRotation,
    PlayerSettings,
    ThemeGroup,
    ZipProgress,
} from '@/types/player';
import { readExifInfoFromFile } from '@/utils/exifDate';
import {
    StoredFolderHandle,
    loadLastDirectoryHandle,
    saveLastDirectoryHandle,
} from '@/utils/folderHandleStore';
import {
    FileSystemDirectoryHandleLike,
    ParsedMediaLibrary,
    applyThemeOverrides,
    cleanFolderTitle,
    extractThemeOverrides,
    isDirectoryPickerSupported,
    openFolderWithPicker,
    parseDataTransfer,
    parseFileList,
    probeVideoDuration,
    readFolderFromHandle,
    writeConfigToDirectory,
    writeConfigToDirectorySilent,
} from '@/utils/mediaLoader';
import {
    ParsedFolderConfig,
    buildFolderConfigJson,
    exportFolderConfigToJson,
    parseFolderConfigFile,
    saveSettings,
} from '@/utils/storage';
import { clearThumbCache } from '@/utils/thumbCache';
import { buildShowZipBlob, readZipToLibrary } from '@/utils/zipShow';

interface UseMediaLibraryOptions {
    settings: PlayerSettings;
    settingsRef: RefObject<PlayerSettings>;
    setSettings: React.Dispatch<React.SetStateAction<PlayerSettings>>;
    langRef: RefObject<Lang>;
    fmt: (template: string, params?: Record<string, string | number>) => string;
    showToast: (msg: string) => void;
    onAudioTracksLoaded: (tracks: AudioTrack[]) => void;
    onLibraryReset: () => void;
}

export function useMediaLibrary({
    settings,
    settingsRef,
    setSettings,
    langRef,
    fmt,
    showToast,
    onAudioTracksLoaded,
    onLibraryReset,
}: UseMediaLibraryOptions) {
    const supportsDirectoryPicker = useMemo(() => isDirectoryPickerSupported(), []);

    const [rootFolderName, setRootFolderName] = useState<string>('');
    const [folderConfigStatus, setFolderConfigStatus] = useState<'loaded' | 'saved' | 'error' | null>(null);
    const [hasWritableFolder, setHasWritableFolder] = useState<boolean>(false);
    const [lastSavedFolder, setLastSavedFolder] = useState<StoredFolderHandle | null>(null);
    const [zipProgress, setZipProgress] = useState<ZipProgress | null>(null);

    const [themes, setThemes] = useState<ThemeGroup[]>([]);
    const [hiddenMediaKeys, setHiddenMediaKeys] = useState<string[]>([]);
    const [favoriteMediaKeys, setFavoriteMediaKeys] = useState<string[]>([]);
    const [mediaRotations, setMediaRotations] = useState<Record<string, MediaRotation>>({});
    const [chapterMediaOrders, setChapterMediaOrders] = useState<Record<string, string[]>>({});
    const [audioFiles, setAudioFiles] = useState<AudioTrack[]>([]);
    const [videoDurations, setVideoDurations] = useState<Record<string, number>>({});
    const [mediaDates, setMediaDates] = useState<Record<string, string>>({});

    const mediaTimestampsRef = useRef<Record<string, number>>({});
    const blobUrlsRef = useRef<string[]>([]);
    const directoryHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
    const skipNextAutoSaveRef = useRef<boolean>(true);
    const autoSaveTimerRef = useRef<number | null>(null);
    const probeRunIdRef = useRef<number>(0);
    const zipBusyRef = useRef<boolean>(false);

    const themesRef = useRef(themes);
    const hiddenMediaKeysRef = useRef(hiddenMediaKeys);
    const favoriteMediaKeysRef = useRef(favoriteMediaKeys);
    const chapterMediaOrdersRef = useRef(chapterMediaOrders);

    themesRef.current = themes;
    hiddenMediaKeysRef.current = hiddenMediaKeys;
    favoriteMediaKeysRef.current = favoriteMediaKeys;
    chapterMediaOrdersRef.current = chapterMediaOrders;

    const hiddenKeySet = useMemo(() => new Set(hiddenMediaKeys), [hiddenMediaKeys]);
    const favoriteKeySet = useMemo(() => new Set(favoriteMediaKeys), [favoriteMediaKeys]);

    const revokeAllBlobs = useCallback(() => {
        clearThumbCache();
        blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        blobUrlsRef.current = [];
    }, []);

    // Cleanup object URLs on unmount / page unload
    useEffect(() => {
        const handleBeforeUnload = () => revokeAllBlobs();
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            revokeAllBlobs();
        };
    }, [revokeAllBlobs]);

    // Load last saved directory handle (Chrome/Edge) on mount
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

    // Auto-save snapshow.json when direct write access is active and autoSaveFolderConfig is enabled
    useEffect(() => {
        if (!hasWritableFolder || !settings.autoSaveFolderConfig || !directoryHandleRef.current) {
            return;
        }
        if (skipNextAutoSaveRef.current) {
            skipNextAutoSaveRef.current = false;
            return;
        }
        if (autoSaveTimerRef.current !== null) {
            window.clearTimeout(autoSaveTimerRef.current);
        }
        autoSaveTimerRef.current = window.setTimeout(() => {
            const handle = directoryHandleRef.current;
            if (!handle) return;
            const fallbackName = getMessages(langRef.current).defaults.folderConfigName;
            const overrides = themes.length > 0 ? extractThemeOverrides(themes) : undefined;
            const hiddenList = hiddenMediaKeys.length > 0 ? hiddenMediaKeys : undefined;
            const favList = favoriteMediaKeys.length > 0 ? favoriteMediaKeys : undefined;
            const orders = Object.keys(chapterMediaOrders).length > 0 ? chapterMediaOrders : undefined;
            const json = buildFolderConfigJson(
                settings,
                overrides,
                rootFolderName || fallbackName,
                hiddenList,
                mediaRotations,
                favList,
                orders
            );
            writeConfigToDirectorySilent(handle, FOLDER_CONFIG_FILENAME, json)
                .then((ok) => {
                    if (ok) {
                        setFolderConfigStatus('saved');
                    } else {
                        setHasWritableFolder(false);
                    }
                })
                .catch(() => {});
        }, 900);

        return () => {
            if (autoSaveTimerRef.current !== null) {
                window.clearTimeout(autoSaveTimerRef.current);
            }
        };
    }, [
        settings,
        themes,
        hiddenMediaKeys,
        favoriteMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        hasWritableFolder,
        rootFolderName,
        langRef,
    ]);

    // Single shared helper to apply parsed snapshow.json configs (used by auto-load & manual import)
    const applyParsedFolderConfig = useCallback(
        (
            config: ParsedFolderConfig,
            options?: { rootFolderNameForTitle?: string; onlyUpdateThemesIfPresent?: boolean }
        ) => {
            skipNextAutoSaveRef.current = true;
            const nextSettings = { ...settingsRef.current, ...config.settings };
            const folderNameForTitle = options?.rootFolderNameForTitle;
            if (
                folderNameForTitle &&
                !isSelectedFilesLabel(folderNameForTitle) &&
                config.settings.stripPrefix !== undefined &&
                config.settings.introTitle === undefined
            ) {
                nextSettings.introTitle = cleanFolderTitle(
                    folderNameForTitle,
                    nextSettings.stripPrefix
                );
            }
            settingsRef.current = nextSettings;
            setSettings(nextSettings);
            saveSettings(nextSettings);

            if (config.hiddenMediaKeys) {
                setHiddenMediaKeys(config.hiddenMediaKeys);
                hiddenMediaKeysRef.current = config.hiddenMediaKeys;
            }
            if (config.favoriteMediaKeys) {
                setFavoriteMediaKeys(config.favoriteMediaKeys);
                favoriteMediaKeysRef.current = config.favoriteMediaKeys;
            }
            if (config.mediaRotations) {
                setMediaRotations(config.mediaRotations);
            }
            if (config.chapterMediaOrders) {
                setChapterMediaOrders(config.chapterMediaOrders);
                chapterMediaOrdersRef.current = config.chapterMediaOrders;
            }

            const shouldUpdateThemes =
                !options?.onlyUpdateThemesIfPresent ||
                (themesRef.current.length > 0 &&
                    (Boolean(config.themeOverrides) || config.settings.stripPrefix !== undefined));

            if (shouldUpdateThemes) {
                setThemes((prev) => {
                    let updated = prev;
                    if (config.settings.stripPrefix !== undefined) {
                        updated = updated.map((theme) => ({
                            ...theme,
                            customTitle: cleanFolderTitle(theme.rawName, nextSettings.stripPrefix),
                        }));
                    }
                    if (config.themeOverrides) {
                        updated = applyThemeOverrides(updated, config.themeOverrides);
                    }
                    themesRef.current = updated;
                    return updated;
                });
            }

            setFolderConfigStatus('loaded');
        },
        [setSettings, settingsRef]
    );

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
            setAudioFiles(parsed.audioFiles);
            setVideoDurations({});
            setMediaDates({});
            mediaTimestampsRef.current = {};
            onAudioTracksLoaded(parsed.audioFiles);

            const runId = probeRunIdRef.current + 1;
            probeRunIdRef.current = runId;

            const totalMedia = parsed.themes.reduce((sum, t) => sum + t.items.length, 0);

            const folderTitle =
                parsed.rootFolderName && !isSelectedFilesLabel(parsed.rootFolderName)
                    ? cleanFolderTitle(parsed.rootFolderName, settingsRef.current.stripPrefix)
                    : '';

            if (folderTitle) {
                const nextSettings = { ...settingsRef.current, introTitle: folderTitle };
                settingsRef.current = nextSettings;
                setSettings(nextSettings);
                saveSettings(nextSettings);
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

            // Asynchronously probe video durations for accurate runtime estimates
            const videoItems = parsed.themes.flatMap((t) =>
                t.items.filter((i) => i.type === 'video')
            );
            if (videoItems.length > 0) {
                (async () => {
                    for (const item of videoItems) {
                        if (probeRunIdRef.current !== runId) return;
                        const dur = await probeVideoDuration(item.url);
                        if (probeRunIdRef.current !== runId) return;
                        if (dur !== null) {
                            setVideoDurations((prev) => ({ ...prev, [item.key]: dur }));
                        }
                    }
                })();
            }

            // Asynchronously read JPEG EXIF capture dates & timestamps from lightweight 64 KB slices
            const imageItems = parsed.themes.flatMap((t) =>
                t.items.filter((i) => i.type === 'image' && i.file)
            );
            if (imageItems.length > 0) {
                (async () => {
                    const batch: Record<string, string> = {};
                    let count = 0;
                    for (const item of imageItems) {
                        if (probeRunIdRef.current !== runId) return;
                        if (!item.file) continue;
                        const info = await readExifInfoFromFile(item.file);
                        if (probeRunIdRef.current !== runId) return;
                        if (info) {
                            batch[item.key] = formatExifTimestampForLang(
                                info.timestampMs,
                                langRef.current
                            );
                            mediaTimestampsRef.current[item.key] = info.timestampMs;
                            count += 1;
                            if (count % 12 === 0) {
                                const snapshot = { ...batch };
                                setMediaDates((prev) => ({ ...prev, ...snapshot }));
                            }
                        }
                    }
                    if (Object.keys(batch).length > 0 && probeRunIdRef.current === runId) {
                        setMediaDates((prev) => ({ ...prev, ...batch }));
                    }
                })();
            }
        },
        [
            applyParsedFolderConfig,
            fmt,
            langRef,
            onAudioTracksLoaded,
            onLibraryReset,
            revokeAllBlobs,
            setSettings,
            settingsRef,
            showToast,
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
                if (err instanceof Error && err.message === 'INVALID_ZIP') {
                    showToast(t.zipInvalid);
                } else {
                    showToast(t.zipLoadError);
                }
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
            if (err instanceof DOMException && err.name === 'SecurityError') {
                showToast(t.writableBlocked);
            } else {
                showToast(t.writableError);
            }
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

            // Capture File System Access handle synchronously before any await (Chrome/Edge)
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
            setSettings((prev) => {
                const next = { ...prev, stripPrefix: checked };
                settingsRef.current = next;
                saveSettings(next);
                return next;
            });
            setThemes((prev) =>
                prev.map((theme) => ({
                    ...theme,
                    customTitle: cleanFolderTitle(theme.rawName, checked),
                }))
            );
        },
        [setSettings, settingsRef]
    );

    const handleToggleThemeEnabled = useCallback((id: string, enabled: boolean) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, enabled } : t)));
    }, []);

    const handleRenameTheme = useCallback((id: string, customTitle: string) => {
        setThemes((prev) => prev.map((t) => (t.id === id ? { ...t, customTitle } : t)));
    }, []);

    const handleMoveTheme = useCallback((fromIndex: number, toIndex: number) => {
        setThemes((prev) => {
            if (
                fromIndex === toIndex ||
                fromIndex < 0 ||
                toIndex < 0 ||
                fromIndex >= prev.length ||
                toIndex >= prev.length
            ) {
                return prev;
            }
            const next = [...prev];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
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
                if (nextVal === 0) {
                    delete next[slideKey];
                } else {
                    next[slideKey] = nextVal;
                }
                const t = getMessages(langRef.current).toasts;
                showToast(nextVal === 0 ? t.rotationReset : fmt(t.rotated, { deg: nextVal }));
                return next;
            });
        },
        [fmt, langRef, showToast]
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
                onProgress: (progress) => setZipProgress(progress),
            });
            const url = URL.createObjectURL(result.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = result.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast(fmt(getMessages(langRef.current).toasts.zipExported, { count: result.fileCount }));
        } catch {
            showToast(getMessages(langRef.current).toasts.zipExportError);
        } finally {
            zipBusyRef.current = false;
            setZipProgress(null);
        }
    }, [audioFiles, fmt, langRef, mediaRotations, rootFolderName, settingsRef, showToast, themes]);

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const overrides = includeThemes ? extractThemeOverrides(themes) : undefined;
            const hiddenList =
                includeThemes && hiddenMediaKeysRef.current.length > 0
                    ? hiddenMediaKeysRef.current
                    : undefined;
            const favList =
                includeThemes && favoriteMediaKeysRef.current.length > 0
                    ? favoriteMediaKeysRef.current
                    : undefined;
            const rotations =
                includeThemes && Object.keys(mediaRotations).length > 0
                    ? mediaRotations
                    : undefined;
            const orders =
                includeThemes && Object.keys(chapterMediaOrdersRef.current).length > 0
                    ? chapterMediaOrdersRef.current
                    : undefined;
            const dirHandle = directoryHandleRef.current;

            const fallbackName = getMessages(langRef.current).defaults.folderConfigName;
            const t = getMessages(langRef.current).toasts;

            if (dirHandle) {
                try {
                    const json = buildFolderConfigJson(
                        { ...settingsRef.current },
                        overrides,
                        rootFolderName || fallbackName,
                        hiddenList,
                        rotations,
                        favList,
                        orders
                    );
                    await writeConfigToDirectory(dirHandle, FOLDER_CONFIG_FILENAME, json);
                    setHasWritableFolder(true);
                    setFolderConfigStatus('saved');
                    showToast(t.configSavedDirect);
                    return;
                } catch (err) {
                    if (err instanceof Error && err.message === 'PERMISSION_DENIED') {
                        showToast(t.configPermissionFallback);
                    } else {
                        showToast(t.configWriteFallback);
                    }
                }
            }

            exportFolderConfigToJson(
                { ...settingsRef.current },
                overrides,
                rootFolderName || fallbackName,
                hiddenList,
                rotations,
                favList,
                orders
            );
            showToast(t.configDownloaded);
        },
        [langRef, mediaRotations, rootFolderName, settingsRef, showToast, themes]
    );

    const handleImportFolderConfigFile = useCallback(
        async (file: File) => {
            const t = getMessages(langRef.current).toasts;
            try {
                const config = await parseFolderConfigFile(file);
                applyParsedFolderConfig(config, { onlyUpdateThemesIfPresent: true });
                showToast(t.configApplied);
            } catch {
                setFolderConfigStatus('error');
                showToast(t.configReadError);
            }
        },
        [applyParsedFolderConfig, langRef, showToast]
    );

    const syncLibraryForLanguage = useCallback((lang: Lang) => {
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
    }, []);

    return {
        supportsDirectoryPicker,
        rootFolderName,
        folderConfigStatus,
        hasWritableFolder,
        lastSavedFolder,
        zipProgress,
        themes,
        hiddenMediaKeys,
        favoriteMediaKeys,
        mediaRotations,
        chapterMediaOrders,
        audioFiles,
        videoDurations,
        mediaDates,
        hiddenKeySet,
        favoriteKeySet,
        mediaTimestampsRef,
        themesRef,
        hiddenMediaKeysRef,
        favoriteMediaKeysRef,
        chapterMediaOrdersRef,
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
        handleExportZip,
        handleExportFolderConfig,
        handleImportFolderConfigFile,
        syncLibraryForLanguage,
    };
}
