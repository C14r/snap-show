import { useEffect, useRef, useState } from 'react';
import {
    ArrowClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    CornersInIcon,
    CornersOutIcon,
    DotsThreeIcon,
    EyeSlashIcon,
    MusicNotesIcon,
    PauseIcon,
    PlayIcon,
    PresentationIcon,
    ProhibitIcon,
    SkipBackIcon,
    SkipForwardIcon,
    SlidersHorizontalIcon,
    SpeakerHighIcon,
    SpeakerSlashIcon,
    SquaresFourIcon,
    StarIcon,
    XIcon,
} from '@phosphor-icons/react';
import { SequenceSlide } from '@/types/player';
import { getPresenterHref, isPresenterChannelSupported } from '@/utils/presenterChannel';
import { useI18n } from '@/i18n';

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
    volume: number;
    isCurrentFavorite: boolean;
    isBlackout: boolean;
    isFullscreen: boolean;
    onPrevTheme: () => void;
    onPrev: () => void;
    onTogglePlay: () => void;
    onNext: () => void;
    onNextTheme: () => void;
    onSkipTrack: () => void;
    onRotateCurrentSlide: () => void;
    onToggleFavoriteCurrent: () => void;
    onHideCurrentSlide: () => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onToggleBlackout: () => void;
    onOpenOverview: () => void;
    onOpenSettings: () => void;
    onToggleFullscreen: () => void;
    onMenuOpenChange?: (open: boolean) => void;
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
    volume,
    isCurrentFavorite,
    isBlackout,
    isFullscreen,
    onPrevTheme,
    onPrev,
    onTogglePlay,
    onNext,
    onNextTheme,
    onSkipTrack,
    onRotateCurrentSlide,
    onToggleFavoriteCurrent,
    onHideCurrentSlide,
    onToggleMute,
    onVolumeChange,
    onToggleBlackout,
    onOpenOverview,
    onOpenSettings,
    onToggleFullscreen,
    onMenuOpenChange,
}: ControlBarProps) {
    const { m, fmt } = useI18n();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [volumePopupOpen, setVolumePopupOpen] = useState(false);
    const volumeWrapRef = useRef<HTMLDivElement | null>(null);
    const presenterSupported = isPresenterChannelSupported();
    const presenterHref = presenterSupported ? getPresenterHref() : '';

    const anyMenuOpen = mobileMenuOpen || volumePopupOpen;

    useEffect(() => {
        if (!visible && anyMenuOpen) {
            setMobileMenuOpen(false);
            setVolumePopupOpen(false);
        }
    }, [visible, anyMenuOpen]);

    useEffect(() => {
        onMenuOpenChange?.(anyMenuOpen);
    }, [anyMenuOpen, onMenuOpenChange]);

    // Close desktop volume popup on outside click or Escape
    useEffect(() => {
        if (!volumePopupOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (volumeWrapRef.current && !volumeWrapRef.current.contains(e.target as Node)) {
                setVolumePopupOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setVolumePopupOpen(false);
            }
        };
        window.addEventListener('mousedown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('mousedown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [volumePopupOpen]);

    const runAndCloseMenu = (action: () => void) => {
        setMobileMenuOpen(false);
        setVolumePopupOpen(false);
        action();
    };

    const canHideCurrent =
        !isBlackout && (currentSlide?.type === 'image' || currentSlide?.type === 'video');
    const canFavoriteCurrent = !isBlackout && currentSlide?.type === 'image';

    let positionLabel = m.controls.ready;
    let mobilePositionLabel = m.controls.ready;
    if (isBlackout) {
        positionLabel = m.controls.blackoutActive;
        mobilePositionLabel = m.controls.blackoutActiveShort;
    } else if (currentSlide) {
        if (currentSlide.type === 'intro' || currentSlide.type === 'outro') {
            positionLabel =
                currentSlide.title ||
                (currentSlide.type === 'intro'
                    ? m.defaults.startFallback
                    : m.defaults.endLabel);
            mobilePositionLabel = positionLabel;
        } else if (currentSlide.type === 'title') {
            positionLabel = currentSlide.themeTitle;
            mobilePositionLabel = currentSlide.themeTitle;
        } else {
            const prefix = currentSlide.type === 'video' ? m.controls.videoPrefix : '';
            positionLabel = `${prefix}${currentSlide.themeTitle} · ${currentSlide.mediaNumber} / ${currentSlide.mediaTotal}`;
            mobilePositionLabel = `${prefix}${currentSlide.themeTitle}`;
        }
    }

    const mobileSlideCountLabel =
        !isBlackout &&
        currentSlide &&
        (currentSlide.type === 'image' || currentSlide.type === 'video')
            ? `${currentSlide.mediaNumber}/${currentSlide.mediaTotal}`
            : '';

    const displayVolume = isMuted ? 0 : volume;

    return (
        <>
            {/* Tap-outside backdrop while mobile action menu is open */}
            {visible && mobileMenuOpen && (
                <div
                    aria-hidden="true"
                    onClick={() => setMobileMenuOpen(false)}
                    className="md:hidden fixed inset-0 z-25 bg-black/45 backdrop-blur-[2px]"
                />
            )}

            <footer
                data-control-bar="true"
                aria-label={m.controls.ariaLabel}
                className={`fixed left-1/2 -translate-x-1/2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] md:bottom-6 w-[calc(100vw-1rem)] max-w-[460px] md:w-[min(95vw,1080px)] md:max-w-none z-30 transition-all duration-300 ${
                    visible
                        ? 'opacity-100 translate-y-0 pointer-events-auto'
                        : 'opacity-0 translate-y-4 pointer-events-none'
                }`}
            >
                {/* Mobile expandable secondary actions sheet */}
                <div
                    aria-hidden={!mobileMenuOpen}
                    className={`md:hidden mb-2 rounded-2xl bg-[#141416]/94 border border-white/12 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.82)] overflow-hidden transition-all duration-200 origin-bottom ${
                        mobileMenuOpen
                            ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                            : 'opacity-0 scale-98 translate-y-2 pointer-events-none max-h-0 mb-0 border-transparent'
                    }`}
                >
                    <div className="max-h-[65vh] overflow-y-auto p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/8">
                            <span className="text-xs font-semibold text-[#d4d4dc] tracking-wide pl-1">
                                {m.controls.moreActions}
                            </span>
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label={m.controls.closeMenuAria}
                                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:text-white active:bg-white/10 transition-colors cursor-pointer"
                            >
                                <XIcon size={18} weight="duotone" />
                            </button>
                        </div>

                        {currentTrackName && (
                            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/5 border border-white/8">
                                <div className="flex items-center gap-2 min-w-0 text-xs text-[#e4e4e7]">
                                    <MusicNotesIcon
                                        size={16}
                                        weight="duotone"
                                        className="text-[#f97316] shrink-0"
                                    />
                                    <span className="truncate">
                                        {currentTrackName}
                                        {trackPositionLabel ? ` (${trackPositionLabel})` : ''}
                                    </span>
                                </div>
                                {hasMultipleTracks && (
                                    <button
                                        type="button"
                                        onClick={onSkipTrack}
                                        aria-label={m.controls.nextTrackAria}
                                        className="h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-[#f4f4f5] bg-white/8 active:bg-white/16 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                                    >
                                        <SkipForwardIcon size={15} weight="duotone" />
                                        <span>{m.controls.nextTrack}</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Mobile inline volume slider */}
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
                                    <span className="font-semibold text-[#e4e4e7]">
                                        {isMuted ? m.controls.muted : fmt(m.formats.percent, { value: volume })}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={1}
                                    aria-label={m.controls.volumeAria}
                                    value={displayVolume}
                                    onChange={(e) => {
                                        const next = parseInt(e.target.value, 10);
                                        if (isMuted && next > 0) onToggleMute();
                                        onVolumeChange(next);
                                    }}
                                    className="w-full accent-[#f97316] cursor-pointer"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={onPrevTheme}
                                className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                            >
                                <SkipBackIcon size={18} weight="duotone" className="shrink-0" />
                                <span className="truncate">{m.controls.prevChapter}</span>
                            </button>
                            <button
                                type="button"
                                onClick={onNextTheme}
                                className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                            >
                                <SkipForwardIcon size={18} weight="duotone" className="shrink-0" />
                                <span className="truncate">{m.controls.nextChapter}</span>
                            </button>

                            {canFavoriteCurrent && (
                                <button
                                    type="button"
                                    onClick={onToggleFavoriteCurrent}
                                    className={`col-span-2 h-11 px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-medium border transition-colors cursor-pointer ${
                                        isCurrentFavorite
                                            ? 'text-[#fb923c] bg-[#f97316]/18 border-[#f97316]/40'
                                            : 'text-[#e4e4e7] bg-white/5 active:bg-white/14 border-white/8'
                                    }`}
                                >
                                    <StarIcon size={17} weight="duotone" className="shrink-0" />
                                    <span className="truncate">
                                        {isCurrentFavorite
                                            ? m.controls.favoriteActive
                                            : m.controls.favoriteAdd}
                                    </span>
                                </button>
                            )}

                            {canHideCurrent && (
                                <>
                                    <button
                                        type="button"
                                        onClick={onRotateCurrentSlide}
                                        className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                                    >
                                        <ArrowClockwiseIcon
                                            size={18}
                                            weight="duotone"
                                            className="shrink-0 text-[#fb923c]"
                                        />
                                        <span className="truncate">{m.controls.rotate}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => runAndCloseMenu(onHideCurrentSlide)}
                                        className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#fca5a5] bg-[#7f1d1d]/25 active:bg-[#7f1d1d]/40 border border-[#f87171]/20 transition-colors cursor-pointer min-w-0"
                                    >
                                        <ProhibitIcon size={18} weight="duotone" className="shrink-0" />
                                        <span className="truncate">{m.controls.hide}</span>
                                    </button>
                                </>
                            )}

                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onToggleBlackout)}
                                className={`h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium border transition-colors cursor-pointer min-w-0 ${
                                    isBlackout
                                        ? 'text-[#fb923c] bg-[#f97316]/18 border-[#f97316]/40'
                                        : 'text-[#e4e4e7] bg-white/5 active:bg-white/14 border-white/8'
                                }`}
                            >
                                <EyeSlashIcon size={18} weight="duotone" className="shrink-0" />
                                <span className="truncate">
                                    {isBlackout ? m.controls.resumePicture : m.controls.blackout}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={onToggleMute}
                                className={`h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium border transition-colors cursor-pointer min-w-0 ${
                                    isMuted
                                        ? 'text-[#a1a1aa] bg-white/4 border-white/8'
                                        : 'text-[#e4e4e7] bg-white/5 active:bg-white/14 border-white/8'
                                }`}
                            >
                                {isMuted ? (
                                    <SpeakerSlashIcon size={18} weight="duotone" className="shrink-0" />
                                ) : (
                                    <SpeakerHighIcon size={18} weight="duotone" className="shrink-0" />
                                )}
                                <span className="truncate">
                                    {isMuted ? m.controls.soundOn : m.controls.soundOff}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onOpenSettings)}
                                className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                            >
                                <SlidersHorizontalIcon
                                    size={18}
                                    weight="duotone"
                                    className="shrink-0"
                                />
                                <span className="truncate">{m.controls.settings}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onToggleFullscreen)}
                                className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                            >
                                {isFullscreen ? (
                                    <CornersInIcon size={18} weight="duotone" className="shrink-0" />
                                ) : (
                                    <CornersOutIcon size={18} weight="duotone" className="shrink-0" />
                                )}
                                <span className="truncate">
                                    {isFullscreen
                                        ? m.controls.exitFullscreen
                                        : m.controls.fullscreen}
                                </span>
                            </button>

                            {presenterSupported && (
                                <a
                                    href={presenterHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="col-span-2 h-11 px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-medium text-[#e4e4e7] bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0"
                                >
                                    <PresentationIcon
                                        size={18}
                                        weight="duotone"
                                        className="shrink-0 text-[#f97316]"
                                    />
                                    <span className="truncate">{m.controls.presenterTitle}</span>
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* Main floating dock */}
                <div className="rounded-2xl bg-[#141416]/90 border border-white/10 px-3 pt-2.5 pb-2.5 md:px-4 md:pt-3 md:pb-3 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.72)]">
                    {/* Slide progress bar + subtle overall show progress */}
                    <div className="mb-2 md:mb-3 flex flex-col gap-1">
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
                                    style={{
                                        width: `${Math.max(0, Math.min(100, overallProgressPct))}%`,
                                    }}
                                />
                            </div>
                        )}
                    </div>

                    {/* Mobile compact layout: 1-line status + 5 thumb-sized primary actions */}
                    <div className="md:hidden flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3 px-1 text-xs tabular-nums min-w-0">
                            <span className="font-semibold text-[#f4f4f5] truncate">
                                {mobilePositionLabel}
                            </span>
                            <span className="text-[#a1a1aa] whitespace-nowrap shrink-0">
                                {[mobileSlideCountLabel, overallProgressLabel.split(' · ')[1]]
                                    .filter(Boolean)
                                    .join(' · ') || overallProgressLabel}
                            </span>
                        </div>

                        <div className="flex items-center justify-between gap-1.5">
                            <button
                                type="button"
                                onClick={onPrev}
                                aria-label={m.controls.prevItem}
                                className="h-11 min-w-[44px] flex-1 rounded-xl inline-flex items-center justify-center text-[#e4e4e7] active:bg-white/12 active:scale-95 transition-all cursor-pointer"
                            >
                                <CaretLeftIcon size={23} weight="duotone" />
                            </button>

                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onOpenOverview)}
                                aria-label={m.controls.overviewAria}
                                className="h-11 min-w-[44px] flex-1 rounded-xl inline-flex items-center justify-center text-[#e4e4e7] active:bg-white/12 active:scale-95 transition-all cursor-pointer"
                            >
                                <SquaresFourIcon size={22} weight="duotone" />
                            </button>

                            <button
                                type="button"
                                onClick={onTogglePlay}
                                aria-label={
                                    isBlackout
                                        ? m.controls.endBlackout
                                        : isPlaying
                                          ? m.controls.pause
                                          : m.controls.play
                                }
                                className="h-12 min-w-[60px] flex-[1.4] rounded-xl inline-flex items-center justify-center bg-[#f97316] active:bg-[#fb923c] text-[#09090b] active:scale-95 transition-all cursor-pointer shadow-[0_6px_18px_rgba(249,115,22,0.32)]"
                            >
                                {isPlaying && !isBlackout ? (
                                    <PauseIcon size={23} weight="duotone" />
                                ) : (
                                    <PlayIcon size={23} weight="duotone" className="ml-0.5" />
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={onNext}
                                aria-label={m.controls.nextItem}
                                className="h-11 min-w-[44px] flex-1 rounded-xl inline-flex items-center justify-center text-[#e4e4e7] active:bg-white/12 active:scale-95 transition-all cursor-pointer"
                            >
                                <CaretRightIcon size={23} weight="duotone" />
                            </button>

                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                aria-label={m.controls.moreActions}
                                aria-expanded={mobileMenuOpen}
                                className={`h-11 min-w-[44px] flex-1 rounded-xl inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
                                    mobileMenuOpen
                                        ? 'bg-white/15 text-white'
                                        : isBlackout
                                          ? 'bg-[#f97316]/18 text-[#fb923c]'
                                          : 'text-[#e4e4e7] active:bg-white/12'
                                }`}
                            >
                                {mobileMenuOpen ? (
                                    <XIcon size={21} weight="duotone" />
                                ) : (
                                    <DotsThreeIcon size={24} weight="bold" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Desktop layout (md+): full single-row Beamer control bar */}
                    <div className="hidden md:flex items-center justify-between gap-3">
                        {/* Playback navigation */}
                        <div className="flex items-center gap-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={onPrevTheme}
                                title={m.controls.prevChapterTitle}
                                aria-label={m.controls.prevChapter}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <SkipBackIcon size={19} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                onClick={onPrev}
                                title={m.controls.prevTitle}
                                aria-label={m.controls.prevItem}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <CaretLeftIcon size={20} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                onClick={onTogglePlay}
                                title={m.controls.playPauseTitle}
                                aria-label={isPlaying ? m.controls.pause : m.controls.play}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] active:scale-95 transition-all cursor-pointer mx-0.5"
                            >
                                {isPlaying ? (
                                    <PauseIcon size={19} weight="duotone" />
                                ) : (
                                    <PlayIcon size={19} weight="duotone" className="ml-0.5" />
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={onNext}
                                title={m.controls.nextTitle}
                                aria-label={m.controls.nextItem}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <CaretRightIcon size={20} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                onClick={onNextTheme}
                                title={m.controls.nextChapterTitle}
                                aria-label={m.controls.nextChapter}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <SkipForwardIcon size={19} weight="duotone" />
                            </button>
                        </div>

                        {/* Center position, remaining time & active music track with optional skip */}
                        <div className="flex flex-col items-center text-center min-w-[140px] flex-1 px-2 overflow-hidden">
                            <div className="text-sm font-semibold text-[#f4f4f5] tabular-nums truncate max-w-full">
                                {positionLabel}
                            </div>
                            <div className="flex items-center justify-center gap-2 max-w-full mt-0.5 text-xs text-[#a1a1aa] tabular-nums">
                                {overallProgressLabel && (
                                    <span className="whitespace-nowrap shrink-0">
                                        {overallProgressLabel}
                                    </span>
                                )}
                                {overallProgressLabel && currentTrackName && (
                                    <span aria-hidden="true" className="text-[#52525b]">
                                        ·
                                    </span>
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
                                                title={m.controls.nextTrackTitle}
                                                aria-label={m.controls.nextTrackAria}
                                                className="inline-flex items-center justify-center w-5 h-5 rounded text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                                            >
                                                <SkipForwardIcon size={13} weight="duotone" />
                                            </button>
                                        )}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Utility controls */}
                        <div className="flex items-center gap-0.5 shrink-0">
                            {canFavoriteCurrent && (
                                <button
                                    type="button"
                                    onClick={onToggleFavoriteCurrent}
                                    title={
                                        isCurrentFavorite
                                            ? m.controls.favoriteRemoveTitle
                                            : m.controls.favoriteAddTitle
                                    }
                                    aria-label={
                                        isCurrentFavorite
                                            ? m.controls.favoriteRemoveAria
                                            : m.controls.favoriteAddAria
                                    }
                                    className={`w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer ${
                                        isCurrentFavorite
                                            ? 'text-[#f97316] bg-[#f97316]/15'
                                            : 'text-[#a1a1aa] hover:text-[#fb923c]'
                                    }`}
                                >
                                    <StarIcon size={18} weight="duotone" />
                                </button>
                            )}
                            {canHideCurrent && (
                                <>
                                    <button
                                        type="button"
                                        onClick={onRotateCurrentSlide}
                                        title={m.controls.rotateTitle}
                                        aria-label={m.controls.rotateAria}
                                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:text-[#fb923c] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                                    >
                                        <ArrowClockwiseIcon size={18} weight="duotone" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={onHideCurrentSlide}
                                        title={m.controls.hideTitle}
                                        aria-label={m.controls.hideAria}
                                        className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:text-[#f87171] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                                    >
                                        <ProhibitIcon size={18} weight="duotone" />
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onOpenOverview)}
                                title={m.controls.overviewTitle}
                                aria-label={m.controls.overviewAria}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <SquaresFourIcon size={19} weight="duotone" />
                            </button>
                            <button
                                type="button"
                                onClick={onToggleBlackout}
                                title={m.controls.blackoutTitle}
                                aria-label={
                                    isBlackout
                                        ? m.controls.endBlackout
                                        : m.controls.blackoutStartAria
                                }
                                className={`w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer ${
                                    isBlackout
                                        ? 'text-[#f97316] bg-[#f97316]/15'
                                        : 'text-[#e4e4e7]'
                                }`}
                            >
                                <EyeSlashIcon size={19} weight="duotone" />
                            </button>

                            {/* Desktop volume button + floating popup slider */}
                            <div ref={volumeWrapRef} className="relative">
                                {volumePopupOpen && (
                                    <div
                                        role="dialog"
                                        aria-label={m.controls.volumeAria}
                                        className="absolute right-0 bottom-full mb-3 w-56 rounded-xl bg-[#141416]/95 border border-white/12 p-3.5 backdrop-blur-xl shadow-[0_18px_40px_rgba(0,0,0,0.78)] flex flex-col gap-2.5"
                                    >
                                        <div className="flex items-center justify-between text-xs tabular-nums">
                                            <span className="font-medium text-[#d4d4dc]">
                                                {m.controls.volume}
                                            </span>
                                            <span className="font-semibold text-white">
                                                {isMuted
                                                    ? m.controls.muted
                                                    : fmt(m.formats.percent, { value: volume })}
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            step={1}
                                            aria-label={m.controls.volumeAria}
                                            value={displayVolume}
                                            onChange={(e) => {
                                                const next = parseInt(e.target.value, 10);
                                                if (isMuted && next > 0) onToggleMute();
                                                onVolumeChange(next);
                                            }}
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
                                )}
                                <button
                                    type="button"
                                    onClick={() => setVolumePopupOpen((prev) => !prev)}
                                    title={m.controls.openVolumeTitle}
                                    aria-label={m.controls.openVolumeAria}
                                    aria-expanded={volumePopupOpen}
                                    className={`w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer ${
                                        volumePopupOpen
                                            ? 'bg-white/15 text-white'
                                            : isMuted
                                              ? 'text-[#7c7c86]'
                                              : 'text-[#e4e4e7]'
                                    }`}
                                >
                                    {isMuted ? (
                                        <SpeakerSlashIcon size={19} weight="duotone" />
                                    ) : (
                                        <SpeakerHighIcon size={19} weight="duotone" />
                                    )}
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={() => runAndCloseMenu(onOpenSettings)}
                                title={m.controls.settingsTitle}
                                aria-label={m.controls.settingsAria}
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                <SlidersHorizontalIcon size={19} weight="duotone" />
                            </button>
                            {presenterSupported && (
                                <a
                                    href={presenterHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={m.controls.presenterTitle}
                                    aria-label={m.controls.presenterAria}
                                    className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:text-[#fb923c] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                                >
                                    <PresentationIcon size={19} weight="duotone" />
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={onToggleFullscreen}
                                title={m.controls.fullscreenTitle}
                                aria-label={
                                    isFullscreen
                                        ? m.controls.exitFullscreen
                                        : m.controls.fullscreen
                                }
                                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#e4e4e7] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                            >
                                {isFullscreen ? (
                                    <CornersInIcon size={19} weight="duotone" />
                                ) : (
                                    <CornersOutIcon size={19} weight="duotone" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </footer>
        </>
    );
}
