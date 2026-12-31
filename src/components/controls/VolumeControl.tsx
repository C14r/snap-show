import { SpeakerHighIcon, SpeakerSlashIcon } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';

interface VolumeControlProps {
    isMuted: boolean;
    volume: number;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    variant: 'inline' | 'popup';
}

export function VolumeControl({
    isMuted,
    volume,
    onToggleMute,
    onVolumeChange,
    variant,
}: VolumeControlProps) {
    const { m, fmt } = useI18n();
    const displayVolume = isMuted ? 0 : volume;

    const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const next = parseInt(e.target.value, 10);
        if (isMuted && next > 0) onToggleMute();
        onVolumeChange(next);
    };

    const valueText = isMuted ? m.controls.muted : fmt(m.formats.percent, { value: volume });

    if (variant === 'popup') {
        return (
            <div
                role="dialog"
                aria-label={m.controls.volumeAria}
                className="absolute right-0 bottom-full mb-3 w-56 rounded-xl bg-[#141416]/95 border border-white/12 p-3.5 backdrop-blur-xl shadow-[0_18px_40px_rgba(0,0,0,0.78)] flex flex-col gap-2.5"
            >
                <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-medium text-[#d4d4dc]">{m.controls.volume}</span>
                    <span className="font-semibold text-white">{valueText}</span>
                </div>
                <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    aria-label={m.controls.volumeAria}
                    value={displayVolume}
                    onChange={handleRangeChange}
                    className="w-full accent-[#f97316] cursor-pointer"
                />
                <button
                    type="button"
                    onClick={onToggleMute}
                    className={`w-full h-9 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        isMuted
                            ? 'bg-[#f97316]/15 border-[#f97316]/40 text-[#fb923c]'
                            : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#e4e4e7]'
                    }`}
                >
                    {isMuted ? (
                        <>
                            <SpeakerHighIcon size={15} weight="duotone" />
                            <span>{m.controls.unmuteShortcut}</span>
                        </>
                    ) : (
                        <>
                            <SpeakerSlashIcon size={15} weight="duotone" />
                            <span>{m.controls.muteShortcut}</span>
                        </>
                    )}
                </button>
            </div>
        );
    }

    return (
        <div className="px-2.5 py-2 rounded-xl bg-white/5 border border-white/8 flex items-center gap-3">
            <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? m.controls.unmute : m.controls.mute}
                className={`w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 cursor-pointer ${
                    isMuted ? 'text-[#a1a1aa] bg-white/5' : 'text-[#f97316] bg-[#f97316]/12'
                }`}
            >
                {isMuted ? (
                    <SpeakerSlashIcon size={18} weight="duotone" />
                ) : (
                    <SpeakerHighIcon size={18} weight="duotone" />
                )}
            </button>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[#a1a1aa] tabular-nums">
                    <span>{m.controls.volume}</span>
                    <span className="font-semibold text-[#e4e4e7]">{valueText}</span>
                </div>
                <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    aria-label={m.controls.volumeAria}
                    value={displayVolume}
                    onChange={handleRangeChange}
                    className="w-full accent-[#f97316] cursor-pointer"
                />
            </div>
        </div>
    );
}
