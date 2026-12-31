import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ThemeGroup } from '@/types/player';
import {
    MediaCheckInput,
    MediaCheckReport,
    runLocalMediaCheck,
} from '@/utils/mediaCheck';

export type MediaCheckStatus = 'idle' | 'running' | 'done' | 'cancelled';

export interface MediaCheckController {
    status: MediaCheckStatus;
    progress: { done: number; total: number };
    report: MediaCheckReport | null;
    activeMediaCount: number;
    isStale: boolean;
    start: () => void;
    cancel: () => void;
    reset: () => void;
}

interface UseMediaCheckOptions {
    themes: ThemeGroup[];
    hiddenKeySet: Set<string>;
}

export function useMediaCheck({ themes, hiddenKeySet }: UseMediaCheckOptions): MediaCheckController {
    const [status, setStatus] = useState<MediaCheckStatus>('idle');
    const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
    const [report, setReport] = useState<MediaCheckReport | null>(null);
    const [reportSignature, setReportSignature] = useState<string>('');

    const runIdRef = useRef<number>(0);
    const cancelledRef = useRef<boolean>(false);

    const { activeItems, hiddenItemCount, sourceSignature } = useMemo(() => {
        const list: MediaCheckInput[] = [];
        let hiddenCount = 0;

        for (const theme of themes) {
            if (!theme.enabled) continue;
            const themeTitle = theme.customTitle || theme.rawName;
            for (const item of theme.items) {
                if (hiddenKeySet.has(item.key)) {
                    hiddenCount += 1;
                    continue;
                }
                list.push({
                    key: item.key,
                    type: item.type,
                    name: item.name,
                    themeTitle,
                    url: item.url,
                    file: item.file,
                    sizeBytes: item.file?.size,
                    mimeType: item.file?.type,
                });
            }
        }

        return {
            activeItems: list,
            hiddenItemCount: hiddenCount,
            sourceSignature: list.map((p) => `${p.type}:${p.key}`).join('\n'),
        };
    }, [themes, hiddenKeySet]);

    const cancel = useCallback(() => {
        cancelledRef.current = true;
        runIdRef.current += 1;
        setStatus((prev) => (prev === 'running' ? 'cancelled' : prev));
    }, []);

    const reset = useCallback(() => {
        cancelledRef.current = true;
        runIdRef.current += 1;
        setStatus('idle');
        setProgress({ done: 0, total: 0 });
        setReport(null);
        setReportSignature('');
    }, []);

    const start = useCallback(() => {
        if (activeItems.length === 0) return;

        const runId = runIdRef.current + 1;
        runIdRef.current = runId;
        cancelledRef.current = false;

        const snapshotItems = activeItems;
        const snapshotSignature = sourceSignature;
        const snapshotHidden = hiddenItemCount;

        setStatus('running');
        setProgress({ done: 0, total: snapshotItems.length });
        setReport(null);

        runLocalMediaCheck({
            items: snapshotItems,
            hiddenSkippedCount: snapshotHidden,
            isCancelled: () => cancelledRef.current || runIdRef.current !== runId,
            onProgress: (done, total) => {
                if (runIdRef.current !== runId) return;
                setProgress({ done, total });
            },
        })
            .then((result) => {
                if (!result || runIdRef.current !== runId) return;
                setReport(result);
                setReportSignature(snapshotSignature);
                setStatus('done');
            })
            .catch(() => {
                if (runIdRef.current !== runId) return;
                setStatus('idle');
            });
    }, [activeItems, hiddenItemCount, sourceSignature]);

    useEffect(() => {
        return () => {
            cancelledRef.current = true;
            runIdRef.current += 1;
        };
    }, []);

    const isStale = status === 'done' && report !== null && reportSignature !== sourceSignature;

    return {
        status,
        progress,
        report,
        activeMediaCount: activeItems.length,
        isStale,
        start,
        cancel,
        reset,
    };
}
