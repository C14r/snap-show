import {
    ArrowClockwiseIcon,
    CornersInIcon,
    CornersOutIcon,
    EyeSlashIcon,
    MusicNotesIcon,
    PresentationIcon,
    ProhibitIcon,
    SkipBackIcon,
    SkipForwardIcon,
    SlidersHorizontalIcon,
    SpeakerHighIcon,
    SpeakerSlashIcon,
    StarIcon,
    XIcon,
} from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { VolumeControl } from '@/components/controls/VolumeControl';

interface MobileActionSheetProps {
    open: boolean;
    currentTrackName: string;
    trackPositionLabel: string;
    hasMultipleTracks: boolean;
    isMuted: boolean;
    volume: number;
    canFavoriteCurrent: boolean;
    isCurrentFavorite: boolean;
    canHideCurrent: boolean;
    isBlackout: boolean;
    isFullscreen: boolean;
    presenterSupported: boolean;
    presenterHref: string;
    onClose: () => void;
    onRunAndClose: (action: () => void) => void;
    onPrevTheme: () => void;
    onNextTheme: () => void;
    onSkipTrack: () => void;
    onToggleFavoriteCurrent: () => void;
    onRotateCurrentSlide: () => void;
    onHideCurrentSlide: () => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onToggleBlackout: () => void;
    onOpenSettings: () => void;
    onToggleFullscreen: () => void;
}

const SHEET_BTN =
    'h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium bg-white/5 active:bg-white/14 border border-white/8 transition-colors cursor-pointer min-w-0';

export function MobileActionSheet({
    open,
    currentTrackName,
    trackPositionLabel,
    hasMultipleTracks,
    isMuted,
    volume,
    canFavoriteCurrent,
    isCurrentFavorite,
    canHideCurrent,
    isBlackout,
    isFullscreen,
    presenterSupported,
    presenterHref,
    onClose,
    onRunAndClose,
    onPrevTheme,
    onNextTheme,
    onSkipTrack,
    onToggleFavoriteCurrent,
    onRotateCurrentSlide,
    onHideCurrentSlide,
    onToggleMute,
    onVolumeChange,
    onToggleBlackout,
    onOpenSettings,
    onToggleFullscreen,
}: MobileActionSheetProps) {
    const { m } = useI18n();

    return (
        <div
            aria-hidden={!open}
            className={`md:hidden mb-2 rounded-2xl bg-[#141416]/94 border border-white/12 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.82)] overflow-hidden transition-all duration-200 origin-bottom ${
                open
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
                        onClick={onClose}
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

                <VolumeControl
                    variant="inline"
                    isMuted={isMuted}
                    volume={volume}
                    onToggleMute={onToggleMute}
                    onVolumeChange={onVolumeChange}
                />

                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={onPrevTheme}
                        className={`${SHEET_BTN} text-[#e4e4e7]`}
                    >
                        <SkipBackIcon size={18} weight="duotone" className="shrink-0" />
                        <span className="truncate">{m.controls.prevChapter}</span>
                    </button>
                    <button
                        type="button"
                        onClick={onNextTheme}
                        className={`${SHEET_BTN} text-[#e4e4e7]`}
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
                                className={`${SHEET_BTN} text-[#e4e4e7]`}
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
                                onClick={() => onRunAndClose(onHideCurrentSlide)}
                                className="h-12 px-3 rounded-xl inline-flex items-center gap-2.5 text-xs font-medium text-[#fca5a5] bg-[#7f1d1d]/25 active:bg-[#7f1d1d]/40 border border-[#f87171]/20 transition-colors cursor-pointer min-w-0"
                            >
                                <ProhibitIcon size={18} weight="duotone" className="shrink-0" />
                                <span className="truncate">{m.controls.hide}</span>
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => onRunAndClose(onToggleBlackout)}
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
                        onClick={() => onRunAndClose(onOpenSettings)}
                        className={`${SHEET_BTN} text-[#e4e4e7]`}
                    >
                        <SlidersHorizontalIcon size={18} weight="duotone" className="shrink-0" />
                        <span className="truncate">{m.controls.settings}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => onRunAndClose(onToggleFullscreen)}
                        className={`${SHEET_BTN} text-[#e4e4e7]`}
                    >
                        {isFullscreen ? (
                            <CornersInIcon size={18} weight="duotone" className="shrink-0" />
                        ) : (
                            <CornersOutIcon size={18} weight="duotone" className="shrink-0" />
                        )}
                        <span className="truncate">
                            {isFullscreen ? m.controls.exitFullscreen : m.controls.fullscreen}
                        </span>
                    </button>

                    {presenterSupported && (
                        <a
                            href={presenterHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={onClose}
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
    );
}
