import {
    ArrowClockwise,
    CaretLeft,
    CaretRight,
    CornersIn,
    CornersOut,
    EyeSlash,
    Pause,
    Play,
    Prohibit,
    SkipBack,
    SkipForward,
    SlidersHorizontal,
    SpeakerHigh,
    SpeakerSlash,
    SquaresFour,
} from '@phosphor-icons/react';
import { SequenceSlide } from '../types/player';

interface ControlBarProps {
    visible: boolean;
    progressPct: number;
    overallProgressPct: number;
    overallProgressLabel: string;
    currentSlide: SequenceSlide | null;
    currentTrackName: string;
    trackPositionLabel: string;
    hasMultipleTracks: boolean;
    isPlaying: boolean;
    isMuted: boolean;
    isBlackout: boolean;
    isFullscreen: boolean;
    onPrevTheme: () => void;
    onPrev: () => void;
    onTogglePlay: () => void;
    onNext: () => void;
    onNextTheme: () => void;
    onSkipTrack: () => void;
    onRotateCurrentSlide: () => void;
    onHideCurrentSlide: () => void;
    onToggleMute: () => void;
    onToggleBlackout: () => void;
    onOpenOverview: () => void;
    onOpenSettings: () => void;
    onToggleFullscreen: () => void;
}

export function ControlBar({
    visible,
    progressPct,
    overallProgressPct,
    overallProgressLabel,
    currentSlide,
    currentTrackName,
    trackPositionLabel,
    hasMultipleTracks,
    isPlaying,
    isMuted,
    isBlackout,
    isFullscreen,
    onPrevTheme,
    onPrev,
    onTogglePlay,
    onNext,
    onNextTheme,
    onSkipTrack,
    onRotateCurrentSlide,
    onHideCurrentSlide,
    onToggleMute,
    onToggleBlackout,
    onOpenOverview,
    onOpenSettings,
    onToggleFullscreen,
}: ControlBarProps) {
    const canHideCurrent =
        !isBlackout && (currentSlide?.type === 'image' || currentSlide?.type === 'video');
    let positionLabel = 'Bereit';
    if (isBlackout) {
        positionLabel = 'Blackout aktiv (B zum Fortsetzen)';
    } else if (currentSlide) {
        if (currentSlide.type === 'intro' || currentSlide.type === 'outro') {
            positionLabel = currentSlide.title || (currentSlide.type === 'intro' ? 'Start' : 'Ende');
        } else if (currentSlide.type === 'title') {
            positionLabel = currentSlide.themeTitle;
        } else {
            const prefix = currentSlide.type === 'video' ? 'Video · ' : '';
            positionLabel = `${prefix}${currentSlide.themeTitle} · ${currentSlide.mediaNumber} / ${currentSlide.mediaTotal}`;
        }
    }

    return (
        <footer
            aria-label="Wiedergabesteuerung"
            className={`fixed left-1/2 bottom-6 -translate-x-1/2 w-[min(95vw,1060px)] rounded-2xl bg-[#141416]/88 border border-white/10 px-4 pt-3 pb-3 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.72)] z-30 transition-all duration-300 ${
                visible
                    ? 'opacity-100 translate-y-0 pointer-events-auto'
                    : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
        >
            {/* Slide progress bar + subtle overall show progress */}
            <div className="mb-3 flex flex-col gap-1">
                <div className="relative w-full h-[3px] bg-white/12 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-[#f97316] rounded-full transition-[width] duration-150 ease-linear"
                        style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
                    />
                </div>
                {overallProgressPct > 0 && (
                    <div className="relative w-full h-[2px] bg-white/6 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-white/35 rounded-full transition-[width] duration-300 ease-out"
                            style={{ width: `${Math.max(0, Math.min(100, overallProgressPct))}%` }}
                        />
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap md:flex-nowrap">
                {/* Playback navigation */}
                <div className="flex items-center gap-0.5 shrink-0">
                    <button
                        type="button"
                        onClick={onPrevTheme}
                        title="Vorheriges Thema (P)"
                        aria-label="Vorheriges Thema"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <SkipBack size={19} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onPrev}
                        title="Zurück (←)"
                        aria-label="Vorheriges Medium"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <CaretLeft size={20} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onTogglePlay}
                        title="Start / Pause (Leertaste)"
                        aria-label={isPlaying ? 'Pause' : 'Wiedergabe'}
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] active:scale-95 transition-all cursor-pointer mx-0.5"
                    >
                        {isPlaying ? (
                            <Pause size={19} weight="duotone" />
                        ) : (
                            <Play size={19} weight="duotone" className="ml-0.5" />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onNext}
                        title="Weiter (→)"
                        aria-label="Nächstes Medium"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <CaretRight size={20} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onNextTheme}
                        title="Nächstes Thema (N)"
                        aria-label="Nächstes Thema"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <SkipForward size={19} weight="duotone" />
                    </button>
                </div>

                {/* Center position, remaining time & active music track with optional skip */}
                <div className="flex flex-col items-center text-center min-w-[140px] flex-1 px-2 overflow-hidden order-first md:order-none w-full md:w-auto">
                    <div className="text-sm font-semibold text-[#f4f4f5] tabular-nums truncate max-w-full">
                        {positionLabel}
                    </div>
                    <div className="flex items-center justify-center gap-2 max-w-full mt-0.5 text-xs text-[#a1a1aa] tabular-nums">
                        {overallProgressLabel && (
                            <span className="whitespace-nowrap shrink-0">{overallProgressLabel}</span>
                        )}
                        {overallProgressLabel && currentTrackName && (
                            <span aria-hidden="true" className="text-[#52525b]">·</span>
                        )}
                        {currentTrackName && (
                            <span className="inline-flex items-center gap-1 min-w-0">
                                <span className="truncate">
                                    ♪ {currentTrackName}
                                    {trackPositionLabel ? ` (${trackPositionLabel})` : ''}
                                </span>
                                {hasMultipleTracks && (
                                    <button
                                        type="button"
                                        onClick={onSkipTrack}
                                        title="Nächster Musiktitel (S)"
                                        aria-label="Nächster Musiktitel"
                                        className="inline-flex items-center justify-center w-5 h-5 rounded text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                                    >
                                        <SkipForward size={13} weight="duotone" />
                                    </button>
                                )}
                            </span>
                        )}
                    </div>
                </div>

                {/* Utility controls */}
                <div className="flex items-center gap-0.5 shrink-0">
                    {canHideCurrent && (
                        <>
                            <button
                                type="button"
                                onClick={onRotateCurrentSlide}
                                title="Um 90° drehen (R / Shift+R)"
                                aria-label="Aktuelles Medium um 90 Grad drehen"
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:text-[#fb923c] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <ArrowClockwise size={18} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                onClick={onHideCurrentSlide}
                                title="Aktuelles Medium ausblenden (H)"
                                aria-label="Aktuelles Medium ausblenden"
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:text-[#f87171] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <Prohibit size={18} weight="duotone" />
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={onOpenOverview}
                        title="Folienübersicht (G)"
                        aria-label="Folienübersicht öffnen"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <SquaresFour size={19} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onToggleBlackout}
                        title="Blackout an/aus (B)"
                        aria-label={isBlackout ? 'Blackout beenden' : 'Bildschirm schwarz schalten'}
                        className={`w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer ${
                            isBlackout ? 'text-[#f97316] bg-[#f97316]/15' : 'text-[#e4e4e7]'
                        }`}
                    >
                        <EyeSlash size={19} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onToggleMute}
                        title="Ton an/aus (M)"
                        aria-label={isMuted ? 'Ton einschalten' : 'Stummschalten'}
                        className={`w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer ${
                            isMuted ? 'text-[#7c7c86]' : 'text-[#e4e4e7]'
                        }`}
                    >
                        {isMuted ? (
                            <SpeakerSlash size={19} weight="duotone" />
                        ) : (
                            <SpeakerHigh size={19} weight="duotone" />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onOpenSettings}
                        title="Einstellungen (E)"
                        aria-label="Einstellungen öffnen"
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        <SlidersHorizontal size={19} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        onClick={onToggleFullscreen}
                        title="Vollbild (F)"
                        aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    >
                        {isFullscreen ? (
                            <CornersIn size={19} weight="duotone" />
                        ) : (
                            <CornersOut size={19} weight="duotone" />
                        )}
                    </button>
                </div>
            </div>
        </footer>
    );
}
