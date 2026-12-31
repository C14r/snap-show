import { RefObject } from 'react';
import {
    ArrowClockwiseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    CornersInIcon,
    CornersOutIcon,
    EyeSlashIcon,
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
} from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { VolumeControl } from '@/components/controls/VolumeControl';

interface DesktopControlRowProps {
    positionLabel: string;
    overallProgressLabel: string;
    currentTrackName: string;
    trackPositionLabel: string;
    hasMultipleTracks: boolean;
    isPlaying: boolean;
    isMuted: boolean;
    volume: number;
    volumePopupOpen: boolean;
    volumeWrapRef: RefObject<HTMLDivElement | null>;
    canFavoriteCurrent: boolean;
    isCurrentFavorite: boolean;
    canHideCurrent: boolean;
    isBlackout: boolean;
    isFullscreen: boolean;
    presenterSupported: boolean;
    presenterHref: string;
    onPrevTheme: () => void;
    onPrev: () => void;
    onTogglePlay: () => void;
    onNext: () => void;
    onNextTheme: () => void;
    onSkipTrack: () => void;
    onToggleFavoriteCurrent: () => void;
    onRotateCurrentSlide: () => void;
    onHideCurrentSlide: () => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onToggleVolumePopup: () => void;
    onToggleBlackout: () => void;
    onOpenOverview: () => void;
    onOpenSettings: () => void;
    onToggleFullscreen: () => void;
    onRunAndClose: (action: () => void) => void;
}

const ICON_BTN =
    'w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all cursor-pointer';

export function DesktopControlRow({
    positionLabel,
    overallProgressLabel,
    currentTrackName,
    trackPositionLabel,
    hasMultipleTracks,
    isPlaying,
    isMuted,
    volume,
    volumePopupOpen,
    volumeWrapRef,
    canFavoriteCurrent,
    isCurrentFavorite,
    canHideCurrent,
    isBlackout,
    isFullscreen,
    presenterSupported,
    presenterHref,
    onPrevTheme,
    onPrev,
    onTogglePlay,
    onNext,
    onNextTheme,
    onSkipTrack,
    onToggleFavoriteCurrent,
    onRotateCurrentSlide,
    onHideCurrentSlide,
    onToggleMute,
    onVolumeChange,
    onToggleVolumePopup,
    onToggleBlackout,
    onOpenOverview,
    onOpenSettings,
    onToggleFullscreen,
    onRunAndClose,
}: DesktopControlRowProps) {
    const { m } = useI18n();

    return (
        <div className="hidden md:flex items-center justify-between gap-3">
            {/* Playback navigation */}
            <div className="flex items-center gap-0.5 shrink-0">
                <button
                    type="button"
                    onClick={onPrevTheme}
                    title={m.controls.prevChapterTitle}
                    aria-label={m.controls.prevChapter}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
                >
                    <SkipBackIcon size={19} weight="duotone" />
                </button>
                <button
                    type="button"
                    onClick={onPrev}
                    title={m.controls.prevTitle}
                    aria-label={m.controls.prevItem}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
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
                    className={`${ICON_BTN} text-[#e4e4e7]`}
                >
                    <CaretRightIcon size={20} weight="duotone" />
                </button>
                <button
                    type="button"
                    onClick={onNextTheme}
                    title={m.controls.nextChapterTitle}
                    aria-label={m.controls.nextChapter}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
                >
                    <SkipForwardIcon size={19} weight="duotone" />
                </button>
            </div>

            {/* Center position, remaining time & active music track */}
            <div className="flex flex-col items-center text-center min-w-[140px] flex-1 px-2 overflow-hidden">
                <div className="text-sm font-semibold text-[#f4f4f5] tabular-nums truncate max-w-full">
                    {positionLabel}
                </div>
                <div className="flex items-center justify-center gap-2 max-w-full mt-0.5 text-xs text-[#a1a1aa] tabular-nums">
                    {overallProgressLabel && (
                        <span className="whitespace-nowrap shrink-0">{overallProgressLabel}</span>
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
                        className={`${ICON_BTN} ${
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
                            className={`${ICON_BTN} text-[#a1a1aa] hover:text-[#fb923c]`}
                        >
                            <ArrowClockwiseIcon size={18} weight="duotone" />
                        </button>
                        <button
                            type="button"
                            onClick={onHideCurrentSlide}
                            title={m.controls.hideTitle}
                            aria-label={m.controls.hideAria}
                            className={`${ICON_BTN} text-[#a1a1aa] hover:text-[#f87171]`}
                        >
                            <ProhibitIcon size={18} weight="duotone" />
                        </button>
                    </>
                )}
                <button
                    type="button"
                    onClick={() => onRunAndClose(onOpenOverview)}
                    title={m.controls.overviewTitle}
                    aria-label={m.controls.overviewAria}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
                >
                    <SquaresFourIcon size={19} weight="duotone" />
                </button>
                <button
                    type="button"
                    onClick={onToggleBlackout}
                    title={m.controls.blackoutTitle}
                    aria-label={isBlackout ? m.controls.endBlackout : m.controls.blackoutStartAria}
                    className={`${ICON_BTN} ${
                        isBlackout ? 'text-[#f97316] bg-[#f97316]/15' : 'text-[#e4e4e7]'
                    }`}
                >
                    <EyeSlashIcon size={19} weight="duotone" />
                </button>

                <div ref={volumeWrapRef} className="relative">
                    {volumePopupOpen && (
                        <VolumeControl
                            variant="popup"
                            isMuted={isMuted}
                            volume={volume}
                            onToggleMute={onToggleMute}
                            onVolumeChange={onVolumeChange}
                        />
                    )}
                    <button
                        type="button"
                        onClick={onToggleVolumePopup}
                        title={m.controls.openVolumeTitle}
                        aria-label={m.controls.openVolumeAria}
                        aria-expanded={volumePopupOpen}
                        className={`${ICON_BTN} ${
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
                    onClick={() => onRunAndClose(onOpenSettings)}
                    title={m.controls.settingsTitle}
                    aria-label={m.controls.settingsAria}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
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
                        className={`${ICON_BTN} text-[#e4e4e7] hover:text-[#fb923c]`}
                    >
                        <PresentationIcon size={19} weight="duotone" />
                    </a>
                )}
                <button
                    type="button"
                    onClick={onToggleFullscreen}
                    title={m.controls.fullscreenTitle}
                    aria-label={isFullscreen ? m.controls.exitFullscreen : m.controls.fullscreen}
                    className={`${ICON_BTN} text-[#e4e4e7]`}
                >
                    {isFullscreen ? (
                        <CornersInIcon size={19} weight="duotone" />
                    ) : (
                        <CornersOutIcon size={19} weight="duotone" />
                    )}
                </button>
            </div>
        </div>
    );
}
