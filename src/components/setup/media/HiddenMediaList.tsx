import { useI18n } from '@/i18n';

export interface HiddenMediaEntry {
    key: string;
    name: string;
    themeTitle: string;
}

interface HiddenMediaListProps {
    entries: HiddenMediaEntry[];
    onUnhideMediaKey: (key: string) => void;
    onUnhideAllMedia: () => void;
}

export function HiddenMediaList({
    entries,
    onUnhideMediaKey,
    onUnhideAllMedia,
}: HiddenMediaListProps) {
    const { m, fmt } = useI18n();

    if (entries.length === 0) return null;

    return (
        <div className="pt-3 border-t border-[#2a2a30] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#d4d4dc] tabular-nums">
                    {fmt(m.media.hiddenTitle, { count: entries.length })}
                </span>
                <button
                    type="button"
                    onClick={onUnhideAllMedia}
                    className="text-xs font-medium text-[#fb923c] hover:text-[#fdba74] transition-colors cursor-pointer"
                >
                    {m.media.unhideAll}
                </button>
            </div>
            <div className="divide-y divide-[#2a2a30] bg-[#0f0f12] border border-[#2a2a30] rounded-lg max-h-32 overflow-y-auto setup-scroll">
                {entries.map((entry) => (
                    <div
                        key={entry.key}
                        className="px-3 py-1.5 flex items-center justify-between gap-3 text-xs"
                    >
                        <span className="truncate text-[#c8c8d0]">
                            <span className="text-[#7c7c86]">{entry.themeTitle} / </span>
                            {entry.name}
                        </span>
                        <button
                            type="button"
                            onClick={() => onUnhideMediaKey(entry.key)}
                            className="text-[#fb923c] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            {m.media.unhideOne}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
