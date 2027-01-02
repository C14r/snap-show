import { DragEvent, useState } from 'react';
import {
    ArrowDownIcon,
    ArrowUpIcon,
    DotsSixVerticalIcon,
    SquaresFourIcon,
} from '@phosphor-icons/react';
import { formatMediaCountForLang, formatTrackCountForLang, useI18n } from '@/i18n';
import { ThemeGroup } from '@/types/player';

interface ThemeChapterListProps {
    themes: ThemeGroup[];
    chapterAudioCounts: Record<string, number>;
    onToggleThemeEnabled: (id: string, enabled: boolean) => void;
    onRenameTheme: (id: string, customTitle: string) => void;
    onMoveTheme: (fromIndex: number, toIndex: number) => void;
    onOpenOverview: (chapterId?: string) => void;
}

export function ThemeChapterList({
    themes,
    chapterAudioCounts,
    onToggleThemeEnabled,
    onRenameTheme,
    onMoveTheme,
    onOpenOverview,
}: ThemeChapterListProps) {
    const { lang, m, fmt } = useI18n();
    const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

    if (themes.length === 0) {
        return <p className="text-sm text-[#7c7c86] py-2">{m.media.emptyHint}</p>;
    }

    const handleDragStart = (index: number, e: DragEvent<HTMLDivElement>) => {
        setDraggedIdx(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
    };

    const handleDragOver = (index: number, e: DragEvent<HTMLDivElement>) => {
        if (draggedIdx === null) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverIdx !== index) {
            setDragOverIdx(index);
        }
    };

    const handleDrop = (index: number, e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (draggedIdx !== null && draggedIdx !== index) {
            onMoveTheme(draggedIdx, index);
        }
        setDraggedIdx(null);
        setDragOverIdx(null);
    };

    const handleDragEnd = () => {
        setDraggedIdx(null);
        setDragOverIdx(null);
    };

    return (
        <div className="divide-y divide-[#2a2a30] border-t border-[#2a2a30] max-h-[380px] overflow-y-auto setup-scroll pr-1">
            {themes.map((theme, idx) => {
                const pCount = theme.items.filter((i) => i.type === 'image').length;
                const vCount = theme.items.filter((i) => i.type === 'video').length;
                const aCount = chapterAudioCounts[theme.id] ?? 0;
                const isDragTarget =
                    dragOverIdx === idx && draggedIdx !== null && draggedIdx !== idx;

                return (
                    <div
                        key={theme.id}
                        draggable
                        onDragStart={(e) => handleDragStart(idx, e)}
                        onDragOver={(e) => handleDragOver(idx, e)}
                        onDrop={(e) => handleDrop(idx, e)}
                        onDragEnd={handleDragEnd}
                        className={`grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-2.5 py-2.5 px-1 transition-colors ${
                            draggedIdx === idx ? 'opacity-45' : ''
                        } ${isDragTarget ? 'bg-[#f97316]/12 border-t-2 border-t-[#f97316]' : ''}`}
                    >
                        <span
                            title={m.media.dragReorderTitle}
                            aria-hidden="true"
                            className="text-[#6f6f78] hover:text-[#d4d4dc] cursor-grab active:cursor-grabbing p-1"
                        >
                            <DotsSixVerticalIcon size={16} weight="duotone" />
                        </span>

                        <input
                            type="checkbox"
                            checked={theme.enabled}
                            onChange={(e) => onToggleThemeEnabled(theme.id, e.target.checked)}
                            aria-label={fmt(m.media.enableThemeAria, { name: theme.customTitle })}
                            className="w-[17px] h-[17px] accent-[#f97316] cursor-pointer"
                        />

                        <input
                            type="text"
                            value={theme.customTitle}
                            title={fmt(m.media.originalFolderTitle, { name: theme.rawName })}
                            onChange={(e) => onRenameTheme(theme.id, e.target.value)}
                            className="w-full min-w-0 bg-transparent hover:bg-[#0f0f12] focus:bg-[#0f0f12] border border-transparent focus:border-[#f97316] rounded-md px-2 py-1 text-sm text-[#f4f4f5] transition-colors"
                        />

                        <span className="text-xs text-[#8e8e98] tabular-nums whitespace-nowrap pr-1">
                            {formatMediaCountForLang(pCount, vCount, lang)}
                            {aCount > 0 ? ` · ${formatTrackCountForLang(aCount, lang)}` : ''}
                        </span>

                        <div className="flex items-center gap-0.5 shrink-0">
                            <button
                                type="button"
                                disabled={!theme.enabled || pCount + vCount === 0}
                                onClick={() => onOpenOverview(theme.id)}
                                aria-label={fmt(m.media.sortChapterAria, { name: theme.customTitle })}
                                title={
                                    theme.enabled
                                        ? m.media.sortChapterTitle
                                        : m.media.chapterDisabledTitle
                                }
                                className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-[#fb923c] hover:bg-[#f97316]/12 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer mr-0.5"
                            >
                                <SquaresFourIcon size={15} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => onMoveTheme(idx, idx - 1)}
                                aria-label={fmt(m.media.moveUpAria, { name: theme.customTitle })}
                                title={m.media.moveUpTitle}
                                className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <ArrowUpIcon size={15} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                disabled={idx === themes.length - 1}
                                onClick={() => onMoveTheme(idx, idx + 1)}
                                aria-label={fmt(m.media.moveDownAria, { name: theme.customTitle })}
                                title={m.media.moveDownTitle}
                                className="w-7 h-7 rounded inline-flex items-center justify-center text-[#8e8e98] hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <ArrowDownIcon size={15} weight="duotone" />
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
