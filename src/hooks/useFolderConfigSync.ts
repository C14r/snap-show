import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Lang, getMessages, isSelectedFilesLabel } from '@/i18n';
import {
    FOLDER_CONFIG_FILENAME,
    MediaRotation,
    PlayerSettings,
    ThemeGroup,
} from '@/types/player';
import {
    FileSystemDirectoryHandleLike,
    writeConfigToDirectory,
    writeConfigToDirectorySilent,
} from '@/utils/fileSystemAccess';
import { cleanFolderTitle } from '@/utils/fileUtils';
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
            const fallbackName = getMessages(langRef.current).defaults.folderConfigName;
            return {
                overrides,
                hiddenList,
                favList,
                rotations,
                orders,
                name: rootFolderName || fallbackName,
            };
        },
        [chapterMediaOrdersRef, favoriteMediaKeysRef, hiddenMediaKeysRef, langRef, mediaRotations, rootFolderName, themes]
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
                Object.keys(chapterMediaOrders).length > 0 ? chapterMediaOrders : undefined
            );
            writeConfigToDirectorySilent(handle, FOLDER_CONFIG_FILENAME, json)
                .then((ok) => {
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
            setChapterMediaOrders,
            setFavoriteMediaKeys,
            setHiddenMediaKeys,
            setMediaRotations,
            setThemes,
            settingsRef,
            themesRef,
        ]
    );

    const handleExportFolderConfig = useCallback(
        async (includeThemes: boolean) => {
            const { overrides, hiddenList, favList, rotations, orders, name } =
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
                name,
                hiddenList,
                rotations,
                favList,
                orders
            );
            showToast(t.configDownloaded);
        },
        [buildCurrentConfigArgs, directoryHandleRef, langRef, setHasWritableFolder, settingsRef, showToast]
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

    return {
        folderConfigStatus,
        setFolderConfigStatus,
        skipNextAutoSaveRef,
        applyParsedFolderConfig,
        handleExportFolderConfig,
        handleImportFolderConfigFile,
    };
}
