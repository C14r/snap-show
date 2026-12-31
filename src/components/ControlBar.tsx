import { useEffect, useRef, useState } from 'react';
import {
    CaretLeftIcon,
    CaretRightIcon,
    DotsThreeIcon,
    PauseIcon,
    PlayIcon,
    SquaresFourIcon,
    XIcon,
} from '@phosphor-icons/react';
import { SequenceSlide } from '@/types/player';
import { getPresenterHref, isPresenterChannelSupported } from '@/utils/presenterChannel';
import { useI18n } from '@/i18n';
import { DualProgressTrack } from '@/components/ui/DualProgressTrack';
import { MobileActionSheet } from '@/components/controls/MobileActionSheet';
import { DesktopControlRow } from '@/components/controls/DesktopControlRow';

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
    const { m } = useI18n();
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

    useEffect(() => {
        if (!volumePopupOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (volumeWrapRef.current && !volumeWrapRef.current.contains(e.target as Node)) {
                setVolumePopupOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setVolumePopupOpen(false);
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
                (currentSlide.type === 'intro' ? m.defaults.startFallback : m.defaults.endLabel);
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

    return (
        <>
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
                <MobileActionSheet
                    open={mobileMenuOpen}
                    currentTrackName={currentTrackName}
                    trackPositionLabel={trackPositionLabel}
                    hasMultipleTracks={hasMultipleTracks}
                    isMuted={isMuted}
                    volume={volume}
                    canFavoriteCurrent={canFavoriteCurrent}
                    isCurrentFavorite={isCurrentFavorite}
                    canHideCurrent={canHideCurrent}
                    isBlackout={isBlackout}
                    isFullscreen={isFullscreen}
                    presenterSupported={presenterSupported}
                    presenterHref={presenterHref}
                    onClose={() => setMobileMenuOpen(false)}
                    onRunAndClose={runAndCloseMenu}
                    onPrevTheme={onPrevTheme}
                    onNextTheme={onNextTheme}
                    onSkipTrack={onSkipTrack}
                    onToggleFavoriteCurrent={onToggleFavoriteCurrent}
                    onRotateCurrentSlide={onRotateCurrentSlide}
                    onHideCurrentSlide={onHideCurrentSlide}
                    onToggleMute={onToggleMute}
                    onVolumeChange={onVolumeChange}
                    onToggleBlackout={onToggleBlackout}
                    onOpenSettings={onOpenSettings}
                    onToggleFullscreen={onToggleFullscreen}
                />

                <div className="rounded-2xl bg-[#141416]/90 border border-white/10 px-3 pt-2.5 pb-2.5 md:px-4 md:pt-3 md:pb-3 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.72)]">
                    <DualProgressTrack
                        progressPct={progressPct}
                        overallProgressPct={overallProgressPct}
                        variant="floating"
                    />

                    {/* Mobile compact layout */}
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

                    <DesktopControlRow
                        positionLabel={positionLabel}
                        overallProgressLabel={overallProgressLabel}
                        currentTrackName={currentTrackName}
                        trackPositionLabel={trackPositionLabel}
                        hasMultipleTracks={hasMultipleTracks}
                        isPlaying={isPlaying}
                        isMuted={isMuted}
                        volume={volume}
                        volumePopupOpen={volumePopupOpen}
                        volumeWrapRef={volumeWrapRef}
                        canFavoriteCurrent={canFavoriteCurrent}
                        isCurrentFavorite={isCurrentFavorite}
                        canHideCurrent={canHideCurrent}
                        isBlackout={isBlackout}
                        isFullscreen={isFullscreen}
                        presenterSupported={presenterSupported}
                        presenterHref={presenterHref}
                        onPrevTheme={onPrevTheme}
                        onPrev={onPrev}
                        onTogglePlay={onTogglePlay}
                        onNext={onNext}
                        onNextTheme={onNextTheme}
                        onSkipTrack={onSkipTrack}
                        onToggleFavoriteCurrent={onToggleFavoriteCurrent}
                        onRotateCurrentSlide={onRotateCurrentSlide}
                        onHideCurrentSlide={onHideCurrentSlide}
                        onToggleMute={onToggleMute}
                        onVolumeChange={onVolumeChange}
                        onToggleVolumePopup={() => setVolumePopupOpen((prev) => !prev)}
                        onToggleBlackout={onToggleBlackout}
                        onOpenOverview={onOpenOverview}
                        onOpenSettings={onOpenSettings}
                        onToggleFullscreen={onToggleFullscreen}
                        onRunAndClose={runAndCloseMenu}
                    />
                </div>
            </footer>
        </>
    );
}
