import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Lang, getMessages, isSelectedFilesLabel } from '@/i18n';
import {
    FOLDER_CONFIG_FILENAME,
    MediaRotation,
    NOTES_FILENAME,
    PlayerSettings,
    ThemeGroup,
} from '@/types/player';
import {
    FileSystemDirectoryHandleLike,
    writeConfigToDirectory,
    writeConfigToDirectorySilent,
} from '@/utils/fileSystemAccess';
import { cleanFolderTitle } from '@/utils/fileUtils';
import { exportNotesMarkdownFile, serializeNotesMarkdown } from '@/utils/notesMarkdown';
import { applyThemeOverrides, extractThemeOverrides } from '@/utils/sequenceBuilder';
import {
    ParsedFolderConfig,
    buildFolderConfigJson,
    exportFolderConfigToJson,
    parseFolderConfigFile,
} from '@/utils/storage';

interface UseFolderConfigSyncOptions {
    settings: PlayerSettings;
    settingsRef: RefObject<PlayerSettings>;
    commitSettings: (
        updater: Partial<PlayerSettings> | ((prev: PlayerSettings) => PlayerSettings)
    ) => void;
    langRef: RefObject<Lang>;
    showToast: (msg: string) => void;
    rootFolderName: string;
    hasWritableFolder: boolean;
    setHasWritableFolder: React.Dispatch<React.SetStateAction<boolean>>;
    directoryHandleRef: RefObject<FileSystemDirectoryHandleLike | null>;
    themes: ThemeGroup[];
    themesRef: RefObject<ThemeGroup[]>;
    setThemes: React.Dispatch<React.SetStateAction<ThemeGroup[]>>;
    hiddenMediaKeys: string[];
    hiddenMediaKeysRef: RefObject<string[]>;
    setHiddenMediaKeys: React.Dispatch<React.SetStateAction<string[]>>;
    favoriteMediaKeys: string[];
    favoriteMediaKeysRef: RefObject<string[]>;
    setFavoriteMediaKeys: React.Dispatch<React.SetStateAction<string[]>>;
    mediaRotations: Record<string, MediaRotation>;
    setMediaRotations: React.Dispatch<React.SetStateAction<Record<string, MediaRotation>>>;
    chapterMediaOrders: Record<string, string[]>;
    chapterMediaOrdersRef: RefObject<Record<string, string[]>>;
    setChapterMediaOrders: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
    presenterNotes: Record<string, string>;
    presenterNotesRef: RefObject<Record<string, string>>;
    setPresenterNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
    mediaCaptions: Record<string, string>;
    mediaCaptionsRef: RefObject<Record<string, string>>;
    setMediaCaptions: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function useFolderConfigSync({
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
}: UseFolderConfigSyncOptions) {
    const [folderConfigStatus, setFolderConfigStatus] = useState<
        'loaded' | 'saved' | 'error' | null
    >(null);
    const skipNextAutoSaveRef = useRef<boolean>(true);
    const autoSaveTimerRef = useRef<number | null>(null);

    const buildCurrentConfigArgs = useCallback(
        (includeThemes: boolean) => {
            const overrides =
                includeThemes && themes.length > 0 ? extractThemeOverrides(themes) : undefined;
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
            const captions =
                includeThemes && Object.keys(mediaCaptionsRef.current).length > 0
                    ? mediaCaptionsRef.current
                    : undefined;
            const fallbackName = getMessages(langRef.current).defaults.folderConfigName;
            return {
                overrides,
                hiddenList,
                favList,
                rotations,
                orders,
                captions,
                name: rootFolderName || fallbackName,
            };
        },
        [
            chapterMediaOrdersRef,
            favoriteMediaKeysRef,
            hiddenMediaKeysRef,
            langRef,
            mediaCaptionsRef,
            mediaRotations,
            rootFolderName,
            themes,
        ]
    );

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
            const json = buildFolderConfigJson(
                settings,
                themes.length > 0 ? extractThemeOverrides(themes) : undefined,
                rootFolderName || fallbackName,
                hiddenMediaKeys.length > 0 ? hiddenMediaKeys : undefined,
                mediaRotations,
                favoriteMediaKeys.length > 0 ? favoriteMediaKeys : undefined,
                Object.keys(chapterMediaOrders).length > 0 ? chapterMediaOrders : undefined,
                undefined,
                Object.keys(mediaCaptions).length > 0 ? mediaCaptions : undefined
            );
            const notesMd = serializeNotesMarkdown({
                title: settings.introTitle || rootFolderName || fallbackName,
                themes,
                notes: presenterNotes,
            });
            writeConfigToDirectorySilent(handle, FOLDER_CONFIG_FILENAME, json)
                .then(async (ok) => {
                    if (ok && notesMd.trim().length > 0) {
                        await writeConfigToDirectorySilent(handle, NOTES_FILENAME, notesMd);
                    }
                    if (ok) setFolderConfigStatus('saved');
                    else setHasWritableFolder(false);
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
        presenterNotes,
        mediaCaptions,
        hasWritableFolder,
        rootFolderName,
        langRef,
        directoryHandleRef,
        setHasWritableFolder,
    ]);

    const applyParsedFolderConfig = useCallback(
        (
            config: ParsedFolderConfig,
            options?: { rootFolderNameForTitle?: string; onlyUpdateThemesIfPresent?: boolean }
        ) => {
            skipNextAutoSaveRef.current = true;
            const folderNameForTitle = options?.rootFolderNameForTitle;
            const nextSettings: PlayerSettings = { ...settingsRef.current, ...config.settings };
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
            commitSettings(nextSettings);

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
            if (config.presenterNotes && Object.keys(presenterNotesRef.current).length === 0) {
                setPresenterNotes(config.presenterNotes);
                presenterNotesRef.current = config.presenterNotes;
            }
            if (config.mediaCaptions) {
                setMediaCaptions(config.mediaCaptions);
                mediaCaptionsRef.current = config.mediaCaptions;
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
        [
            chapterMediaOrdersRef,
            commitSettings,
            favoriteMediaKeysRef,
            hiddenMediaKeysRef,
            mediaCaptionsRef,
            presenterNotesRef,
            setChapterMediaOrders,
            setFavoriteMediaKeys,
            setHiddenMediaKeys,
            setMediaCaptions,
            setMediaRotations,
            setPresenterNotes,
            setThemes,
            settingsRef,
            themesRef,
        ]
    );

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const { overrides, hiddenList, favList, rotations, orders, captions, name } =
                buildCurrentConfigArgs(includeThemes);
            const dirHandle = directoryHandleRef.current;
            const t = getMessages(langRef.current).toasts;

            if (dirHandle) {
                try {
                    const json = buildFolderConfigJson(
                        { ...settingsRef.current },
                        overrides,
                        name,
                        hiddenList,
                        rotations,
                        favList,
                        orders,
                        undefined,
                        captions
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
                name,
                hiddenList,
                rotations,
                favList,
                orders,
                undefined,
                captions
            );
            showToast(t.configDownloaded);
        },
        [buildCurrentConfigArgs, directoryHandleRef, langRef, setHasWritableFolder, settingsRef, showToast]
    );

    const handleExportNotes = useCallback(async (): Promise<boolean> => {
        const msgs = getMessages(langRef.current);
        const fallbackName = msgs.defaults.presentationFallback;
        const markdown = serializeNotesMarkdown({
            title: settingsRef.current.introTitle || rootFolderName || fallbackName,
            themes: themesRef.current,
            notes: presenterNotesRef.current,
        });
        if (!markdown.trim()) {
            showToast(msgs.toasts.notesExportEmpty);
            return false;
        }
        const dirHandle = directoryHandleRef.current;
        if (dirHandle) {
            try {
                await writeConfigToDirectory(dirHandle, NOTES_FILENAME, markdown);
                setHasWritableFolder(true);
                showToast(msgs.toasts.notesSavedDirect);
                return true;
            } catch {
                // Fall back to download below
            }
        }
        exportNotesMarkdownFile(markdown, NOTES_FILENAME);
        showToast(msgs.toasts.notesDownloaded);
        return true;
    }, [directoryHandleRef, langRef, presenterNotesRef, rootFolderName, setHasWritableFolder, settingsRef, showToast, themesRef]);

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

    return {
        folderConfigStatus,
        setFolderConfigStatus,
        skipNextAutoSaveRef,
        applyParsedFolderConfig,
        handleExportFolderConfig,
        handleExportNotes,
        handleImportFolderConfigFile,
    };
}
