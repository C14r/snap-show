import { FileSystemDirectoryHandleLike } from '@/utils/mediaLoader';

const DB_NAME = 'snapshow_handles_v1';
const STORE_NAME = 'handles';
const LAST_FOLDER_KEY = 'last_folder';

export interface StoredFolderHandle {
    name: string;
    handle: FileSystemDirectoryHandleLike;
    savedAt: string;
}

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function saveLastDirectoryHandle(
    handle: FileSystemDirectoryHandleLike,
    name: string
): Promise<void> {
    try {
        const db = await openDb();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const record: StoredFolderHandle = {
                name,
                handle,
                savedAt: new Date().toISOString(),
            };
            store.put(record, LAST_FOLDER_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    } catch {
        // Ignore IndexedDB quota or private-mode restrictions
    }
}

export async function loadLastDirectoryHandle(): Promise<StoredFolderHandle | null> {
    try {
        const db = await openDb();
        const result = await new Promise<StoredFolderHandle | null>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(LAST_FOLDER_KEY);
            req.onsuccess = () => {
                const value = req.result as StoredFolderHandle | undefined;
                if (value && value.handle && value.handle.kind === 'directory' && typeof value.name === 'string') {
                    resolve(value);
                } else {
                    resolve(null);
                }
            };
            req.onerror = () => reject(req.error);
        });
        db.close();
        return result;
    } catch {
        return null;
    }
}

export async function clearLastDirectoryHandle(): Promise<void> {
    try {
        const db = await openDb();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(LAST_FOLDER_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    } catch {
        // Ignore errors
    }
}
