import { useEffect, useRef, useState } from 'react';
import {
    ArrowCounterClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    EyeSlashIcon,
    MusicNotesIcon,
    PauseIcon,
    PlayIcon,
    SkipBackIcon,
    SkipForwardIcon,
    SpeakerHighIcon,
    SpeakerSlashIcon,
} from '@phosphor-icons/react';
import { Messages } from '@/i18n';
import { PresenterCommand, PresenterSnapshot } from '@/utils/presenterChannel';
import { DualProgressTrack } from '@/components/ui/DualProgressTrack';

interface PresenterTransportDockProps {
    snapshot: PresenterSnapshot;
    labels: Messages['presenter'];
    onCommand: (command: PresenterCommand) => void;
    onPrimaryAction: () => void;
}

const BTN_BASE =
    'h-10 rounded-lg inline-flex items-center justify-center gap-1.5 text-sm font-medium bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#f4f4f5] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:pointer-events-none';

export function PresenterTransportDock({
    snapshot,
    labels,
    onCommand,
    onPrimaryAction,
}: PresenterTransportDockProps) {
    const [localVolume, setLocalVolume] = useState<number>(snapshot.volume);
    const draggingRef = useRef<boolean>(false);

    useEffect(() => {
        if (!draggingRef.current) {
            setLocalVolume(snapshot.volume);
        }
    }, [snapshot.volume]);

    const handleVolumeInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = Number(e.target.value);
        setLocalVolume(val);
        onCommand({ type: 'setVolume', volume: val });
    };

    const effectiveVolumePct = snapshot.isMuted ? 0 : localVolume;

    return (
        <footer className="border-t border-[#2a2a30] bg-[#111113] shrink-0">
            <DualProgressTrack
                progressPct={snapshot.progressPct}
                overallProgressPct={snapshot.overallProgressPct}
                variant="dock"
            />

            <div className="px-4 md:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Transport & Blackout */}
                <div className="flex items-center gap-2 flex-wrap justify-center lg:justify-start">
                    <button
                        type="button"
                        onClick={() => onCommand({ type: 'prevTheme' })}
                        title={`${labels.prevChapter} (P)`}
                        aria-label={labels.prevChapter}
                        className={`${BTN_BASE} w-10`}
                    >
                        <SkipBackIcon size={17} weight="duotone" />
                    </button>

                    <button
                        type="button"
                        onClick={() => onCommand({ type: 'prev' })}
                        title={`${labels.prev} (←)`}
                        className={`${BTN_BASE} px-3.5`}
                    >
                        <CaretLeftIcon size={17} weight="duotone" />
                        <span className="hidden sm:inline">{labels.prev}</span>
                    </button>

                    <button
                        type="button"
                        onClick={onPrimaryAction}
                        className="h-10 px-5 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        {snapshot.showEnded ? (
                            <>
                                <ArrowCounterClockwiseIcon size={17} weight="duotone" />
                                <span>{labels.restart}</span>
                            </>
                        ) : snapshot.isPlaying && !snapshot.isBlackout ? (
                            <>
                                <PauseIcon size={17} weight="duotone" />
                                <span>{labels.pause}</span>
                            </>
                        ) : (
                            <>
                                <PlayIcon size={17} weight="duotone" className="ml-0.5" />
                                <span>{labels.play}</span>
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => onCommand({ type: 'next' })}
                        title={`${labels.next} (→)`}
                        className={`${BTN_BASE} px-3.5`}
                    >
                        <span className="hidden sm:inline">{labels.next}</span>
                        <CaretRightIcon size={17} weight="duotone" />
                    </button>

                    <button
                        type="button"
                        onClick={() => onCommand({ type: 'nextTheme' })}
                        title={`${labels.nextChapter} (N)`}
                        aria-label={labels.nextChapter}
                        className={`${BTN_BASE} w-10`}
                    >
                        <SkipForwardIcon size={17} weight="duotone" />
                    </button>

                    <button
                        type="button"
                        aria-pressed={snapshot.isBlackout}
                        onClick={() => onCommand({ type: 'toggleBlackout' })}
                        title={`${labels.blackout} (B)`}
                        className={`h-10 px-3.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            snapshot.isBlackout
                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                        }`}
                    >
                        <EyeSlashIcon size={17} weight="duotone" />
                        <span>
                            {snapshot.isBlackout ? labels.blackoutActive : labels.blackout}
                        </span>
                    </button>
                </div>

                {/* Audio Deck */}
                <div className="flex items-center gap-2.5 flex-wrap justify-center lg:justify-end min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 max-w-[240px] text-xs text-[#a1a1aa]">
                        <MusicNotesIcon
                            size={15}
                            weight="duotone"
                            className={snapshot.hasAudio ? 'text-[#fb923c] shrink-0' : 'text-[#52525b] shrink-0'}
                        />
                        <span className="truncate">
                            {snapshot.hasAudio
                                ? `${snapshot.currentTrackName || labels.audioLabel}${
                                      snapshot.trackPositionLabel
                                          ? ` (${snapshot.trackPositionLabel})`
                                          : ''
                                  }`
                                : labels.noAudio}
                        </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            disabled={!snapshot.hasMultipleTracks}
                            onClick={() => onCommand({ type: 'prevTrack' })}
                            title={labels.prevTrack}
                            aria-label={labels.prevTrack}
                            className="w-8 h-8 rounded-md inline-flex items-center justify-center bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#e4e4e7] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                        >
                            <SkipBackIcon size={14} weight="duotone" />
                        </button>

                        <button
                            type="button"
                            disabled={!snapshot.hasMultipleTracks}
                            onClick={() => onCommand({ type: 'nextTrack' })}
                            title={`${labels.nextTrack} (S)`}
                            aria-label={labels.nextTrack}
                            className="w-8 h-8 rounded-md inline-flex items-center justify-center bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#e4e4e7] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                        >
                            <SkipForwardIcon size={14} weight="duotone" />
                        </button>

                        <button
                            type="button"
                            onClick={() => onCommand({ type: 'toggleMute' })}
                            aria-pressed={snapshot.isMuted}
                            title={`${snapshot.isMuted ? labels.unmute : labels.mute} (M)`}
                            aria-label={snapshot.isMuted ? labels.unmute : labels.mute}
                            className={`w-8 h-8 rounded-md inline-flex items-center justify-center border transition-colors cursor-pointer ${
                                snapshot.isMuted
                                    ? 'bg-[#f97316]/18 border-[#f97316]/50 text-[#fb923c]'
                                    : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                            }`}
                        >
                            {snapshot.isMuted ? (
                                <SpeakerSlashIcon size={15} weight="duotone" />
                            ) : (
                                <SpeakerHighIcon size={15} weight="duotone" />
                            )}
                        </button>

                        <div className="flex items-center gap-2 pl-1">
                            <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={effectiveVolumePct}
                                onPointerDown={() => {
                                    draggingRef.current = true;
                                }}
                                onPointerUp={() => {
                                    draggingRef.current = false;
                                }}
                                onPointerCancel={() => {
                                    draggingRef.current = false;
                                }}
                                onChange={handleVolumeInput}
                                aria-label={labels.volumeAria}
                                className="w-24 sm:w-28 h-1.5 rounded-full accent-[#f97316] bg-[#2a2a30] cursor-pointer"
                            />
                            <span className="w-9 text-right text-xs font-mono tabular-nums text-[#a1a1aa]">
                                {effectiveVolumePct}%
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
}
