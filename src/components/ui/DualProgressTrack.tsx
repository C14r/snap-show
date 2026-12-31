interface DualProgressTrackProps {
    progressPct: number;
    overallProgressPct: number;
    variant?: 'floating' | 'dock';
}

export function DualProgressTrack({
    progressPct,
    overallProgressPct,
    variant = 'floating',
}: DualProgressTrackProps) {
    const slideWidth = `${Math.max(0, Math.min(100, progressPct))}%`;
    const totalWidth = `${Math.max(0, Math.min(100, overallProgressPct))}%`;

    if (variant === 'dock') {
        return (
            <div className="flex flex-col">
                <div className="h-[3px] w-full bg-[#1b1b20] overflow-hidden">
                    <div
                        className="h-full bg-[#f97316] transition-[width] duration-150"
                        style={{ width: slideWidth }}
                    />
                </div>
                <div className="h-[2px] w-full bg-[#141416] overflow-hidden">
                    <div
                        className="h-full bg-[#f97316]/45 transition-[width] duration-200"
                        style={{ width: totalWidth }}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="mb-2 md:mb-3 flex flex-col gap-1">
            <div className="relative w-full h-[3px] bg-white/12 rounded-full overflow-hidden">
                <div
                    className="h-full bg-[#f97316] rounded-full transition-[width] duration-150 ease-linear"
                    style={{ width: slideWidth }}
                />
            </div>
            {overallProgressPct > 0 && (
                <div className="relative w-full h-[2px] bg-white/6 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-white/35 rounded-full transition-[width] duration-300 ease-out"
                        style={{ width: totalWidth }}
                    />
                </div>
            )}
        </div>
    );
}
