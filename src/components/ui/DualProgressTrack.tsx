interface DualProgressTrackProps {
    progressPct: number;
    overallProgressPct: number;
    variant?: 'floating' | 'dock';
}

function clampRatio(pct: number): number {
    return Math.max(0, Math.min(1, pct / 100));
}

export function DualProgressTrack({
    progressPct,
    overallProgressPct,
    variant = 'floating',
}: DualProgressTrackProps) {
    const slideScale = clampRatio(progressPct);
    const totalScale = clampRatio(overallProgressPct);

    if (variant === 'dock') {
        return (
            <div className="flex flex-col">
                <div className="h-[3px] w-full bg-[#1b1b20] overflow-hidden">
                    <div
                        className="h-full w-full bg-[#f97316] origin-left transition-transform duration-200 ease-linear will-change-transform"
                        style={{ transform: `scaleX(${slideScale})` }}
                    />
                </div>
                <div className="h-[2px] w-full bg-[#141416] overflow-hidden">
                    <div
                        className="h-full w-full bg-[#f97316]/45 origin-left transition-transform duration-200 ease-out will-change-transform"
                        style={{ transform: `scaleX(${totalScale})` }}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="mb-2 md:mb-3 flex flex-col gap-1">
            <div className="relative w-full h-[3px] bg-white/12 rounded-full overflow-hidden">
                <div
                    className="h-full w-full bg-[#f97316] rounded-full origin-left transition-transform duration-200 ease-linear will-change-transform"
                    style={{ transform: `scaleX(${slideScale})` }}
                />
            </div>
            {overallProgressPct > 0 && (
                <div className="relative w-full h-[2px] bg-white/6 rounded-full overflow-hidden">
                    <div
                        className="h-full w-full bg-white/35 rounded-full origin-left transition-transform duration-300 ease-out will-change-transform"
                        style={{ transform: `scaleX(${totalScale})` }}
                    />
                </div>
            )}
        </div>
    );
}
