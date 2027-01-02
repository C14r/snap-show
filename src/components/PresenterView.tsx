import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ArrowClockwiseIcon,
    ArrowSquareOutIcon,
    CornersInIcon,
    CornersOutIcon,
    EyeSlashIcon,
    GridFourIcon,
    InfoIcon,
    ProhibitIcon,
    SlidersHorizontalIcon,
    SquaresFourIcon,
    StarIcon,
    WarningIcon,
    XIcon,
} from '@phosphor-icons/react';
import { getMessages, useI18n } from '@/i18n';
import {
    PRESENTER_CHANNEL_NAME,
    PresenterCommand,
    PresenterMessage,
    PresenterNotice,
    PresenterOutlinePayload,
    PresenterSlidePreview,
    PresenterSnapshot,
    getMainAppHref,
    isPresenterChannelSupported,
} from '@/utils/presenterChannel';
import { SlidePreviewFrame } from '@/components/presenter/SlidePreviewFrame';
import { PresenterNotesEditor } from '@/components/presenter/PresenterNotesEditor';
import { PresenterSlideStrip } from '@/components/presenter/PresenterSlideStrip';
import { PresenterTransportDock } from '@/components/presenter/PresenterTransportDock';

const EMPTY_OUTLINE: PresenterOutlinePayload = {
    outlineSlides: [],
    chapters: [],
    presenterNotes: {},
    mediaCaptions: {},
    updatedAt: 0,
};

function formatClock(date: Date, lang: 'de' | 'en'): string {
    return date.toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
}

function formatDurationShort(sec: number | undefined, lang: 'de' | 'en'): string {
    if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
    if (sec < 60) {
        const rounded = Math.round(sec * 10) / 10;
        const text = Number.isInteger(rounded)
            ? String(rounded)
            : rounded.toFixed(1).replace('.', lang === 'de' ? ',' : '.');
        return `${text} s`;
    }
    const mins = Math.floor(sec / 60);
    const rem = Math.round(sec % 60);
    return `${mins}:${String(rem).padStart(2, '0')} min`;
}

export function PresenterView() {
    const { lang: fallbackLang } = useI18n();
    const supported = isPresenterChannelSupported();
    const channelRef = useRef<BroadcastChannel | null>(null);

    const [snapshot, setSnapshot] = useState<PresenterSnapshot | null>(null);
    const [outline, setOutline] = useState<PresenterOutlinePayload>(EMPTY_OUTLINE);
    const [dismissedNoticeId, setDismissedNoticeId] = useState<number>(0);
    const [now, setNow] = useState<Date>(() => new Date());
    const [captionDraft, setCaptionDraft] = useState<string>('');
    const captionDebounceRef = useRef<number | null>(null);
    const activeCaptionKeyRef = useRef<string>('');
    const captionDirtyRef = useRef<boolean>(false);

    const effectiveLang = snapshot?.lang ?? fallbackLang;
    const msgs = getMessages(effectiveLang);
    const p = msgs.presenter;

    useEffect(() => {
        document.title = p.pageTitle;
    }, [p.pageTitle]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    const sendCommand = useCallback((command: PresenterCommand) => {
        const channel = channelRef.current;
        if (!channel) return;
        try {
            const msg: PresenterMessage = { type: 'COMMAND', command };
            channel.postMessage(msg);
        } catch {
            // Ignore closed channel errors
        }
    }, []);

    const handleSaveNote = useCallback(
        (slideKey: string, text: string) => {
            setOutline((prev) => {
                const nextNotes = { ...prev.presenterNotes };
                if (text.trim().length === 0) {
                    delete nextNotes[slideKey];
                } else {
                    nextNotes[slideKey] = text;
                }
                const nextSlides = prev.outlineSlides.map((s) =>
                    s.slideKey === slideKey ? { ...s, hasNote: text.trim().length > 0 } : s
                );
                return {
                    ...prev,
                    presenterNotes: nextNotes,
                    outlineSlides: nextSlides,
                };
            });
            sendCommand({ type: 'setPresenterNote', slideKey, text });
        },
        [sendCommand]
    );

    const handleSaveCaption = useCallback(
        (slideKey: string, text: string) => {
            const trimmed = text.trim();
            setOutline((prev) => {
                const nextCaptions = { ...prev.mediaCaptions };
                if (trimmed.length === 0) {
                    delete nextCaptions[slideKey];
                } else {
                    nextCaptions[slideKey] = trimmed;
                }
                return {
                    ...prev,
                    mediaCaptions: nextCaptions,
                };
            });
            sendCommand({ type: 'setMediaCaption', slideKey, text: trimmed });
        },
        [sendCommand]
    );

    const currentSlideKey = snapshot?.currentSlide?.slideKey ?? '';
    const savedCurrentCaption = currentSlideKey
        ? outline.mediaCaptions[currentSlideKey] ?? snapshot?.currentSlide?.caption ?? ''
        : '';

    useEffect(() => {
        if (activeCaptionKeyRef.current !== currentSlideKey) {
            if (captionDebounceRef.current !== null) {
                window.clearTimeout(captionDebounceRef.current);
                captionDebounceRef.current = null;
            }
            activeCaptionKeyRef.current = currentSlideKey;
            captionDirtyRef.current = false;
            setCaptionDraft(savedCurrentCaption);
        } else if (!captionDirtyRef.current) {
            setCaptionDraft(savedCurrentCaption);
        }
    }, [currentSlideKey, savedCurrentCaption]);

    useEffect(() => {
        return () => {
            if (captionDebounceRef.current !== null) {
                window.clearTimeout(captionDebounceRef.current);
            }
        };
    }, []);

    const handleCaptionChange = (value: string) => {
        if (!currentSlideKey) return;
        captionDirtyRef.current = true;
        setCaptionDraft(value);
        if (captionDebounceRef.current !== null) {
            window.clearTimeout(captionDebounceRef.current);
        }
        const slideKey = currentSlideKey;
        captionDebounceRef.current = window.setTimeout(() => {
            captionDebounceRef.current = null;
            captionDirtyRef.current = false;
            handleSaveCaption(slideKey, value);
        }, 280);
    };

    const flushCaptionDraft = () => {
        if (!currentSlideKey) return;
        if (captionDebounceRef.current !== null) {
            window.clearTimeout(captionDebounceRef.current);
            captionDebounceRef.current = null;
        }
        if (captionDirtyRef.current) {
            captionDirtyRef.current = false;
            handleSaveCaption(currentSlideKey, captionDraft);
        }
    };

    const triggerPrimaryAction = useCallback(() => {
        if (!snapshot) return;
        if (snapshot.isBlackout) sendCommand({ type: 'toggleBlackout' });
        else if (snapshot.showEnded) sendCommand({ type: 'restart' });
        else sendCommand({ type: 'togglePlay' });
    }, [sendCommand, snapshot]);

    useEffect(() => {
        if (!supported) return;

        const channel = new BroadcastChannel(PRESENTER_CHANNEL_NAME);
        channelRef.current = channel;

        const handleMessage = (event: MessageEvent<PresenterMessage>) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'STATE') {
                setSnapshot(data.payload);
            } else if (data.type === 'OUTLINE') {
                setOutline(data.payload);
            } else if (data.type === 'DISCONNECT') {
                setSnapshot(null);
                setOutline(EMPTY_OUTLINE);
            }
        };

        const sendBye = () => {
            try {
                const bye: PresenterMessage = { type: 'CLIENT_BYE' };
                channel.postMessage(bye);
            } catch {
                // Ignore closed channel errors
            }
        };

        channel.addEventListener('message', handleMessage);
        window.addEventListener('beforeunload', sendBye);
        try {
            const req: PresenterMessage = { type: 'REQUEST_STATE' };
            channel.postMessage(req);
        } catch {
            // Ignore closed channel errors
        }

        return () => {
            window.removeEventListener('beforeunload', sendBye);
            channel.removeEventListener('message', handleMessage);
            sendBye();
            channel.close();
            channelRef.current = null;
        };
    }, [supported]);

    // Mirror main-app keyboard shortcuts inside the presenter tab (suppressed while typing)
    useEffect(() => {
        if (!snapshot?.isStarted) return;

        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName?.toLowerCase();
            if (
                tag === 'input' ||
                tag === 'textarea' ||
                tag === 'select' ||
                target?.isContentEditable
            ) {
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) return;

            const key = e.key;
            if (key === ' ') {
                e.preventDefault();
                triggerPrimaryAction();
            } else if (key === 'ArrowRight') {
                e.preventDefault();
                sendCommand({ type: 'next' });
            } else if (key === 'ArrowLeft') {
                e.preventDefault();
                sendCommand({ type: 'prev' });
            } else if (key === 'n' || key === 'N') {
                e.preventDefault();
                sendCommand({ type: 'nextTheme' });
            } else if (key === 'p' || key === 'P') {
                e.preventDefault();
                sendCommand({ type: 'prevTheme' });
            } else if (key === 'b' || key === 'B' || (key === 'Escape' && snapshot.isBlackout)) {
                e.preventDefault();
                sendCommand({ type: 'toggleBlackout' });
            } else if (key === 'r' || key === 'R') {
                if (snapshot.canCurateCurrent) {
                    e.preventDefault();
                    sendCommand({ type: 'rotateCurrentSlide', delta: e.shiftKey ? -90 : 90 });
                }
            } else if (key === '*' || key === 'l' || key === 'L') {
                if (snapshot.canFavoriteCurrent) {
                    e.preventDefault();
                    sendCommand({ type: 'toggleFavoriteCurrent' });
                }
            } else if (key === 'h' || key === 'H') {
                if (snapshot.canCurateCurrent) {
                    e.preventDefault();
                    sendCommand({ type: 'hideCurrentSlide' });
                }
            } else if (key === 'm' || key === 'M') {
                e.preventDefault();
                sendCommand({ type: 'toggleMute' });
            } else if (key === 's' || key === 'S') {
                if (snapshot.hasMultipleTracks) {
                    e.preventDefault();
                    sendCommand({ type: 'nextTrack' });
                }
            } else if (key === 'g' || key === 'G') {
                e.preventDefault();
                sendCommand({ type: 'toggleOverview' });
            } else if (key === 'f' || key === 'F') {
                e.preventDefault();
                sendCommand({ type: 'toggleFullscreen' });
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [sendCommand, snapshot, triggerPrimaryAction]);

    const clockText = formatClock(now, effectiveLang);
    const current = snapshot?.currentSlide ?? null;
    const next = snapshot?.nextSlide ?? null;

    const getSlideHeading = (slide: PresenterSlidePreview | null): string => {
        if (!slide) return '';
        if (slide.type === 'intro') return slide.title || p.introLabel;
        if (slide.type === 'outro') return slide.title || p.outroLabel;
        if (slide.type === 'title') return slide.title || slide.themeTitle || p.chapterLabel;
        if (slide.type === 'map') return slide.title || p.mapLabel;
        return slide.name || slide.themeTitle || p.slideFallback;
    };

    const metadataParts: string[] = [];
    if (current) {
        if (current.type === 'video') metadataParts.push(p.videoLabel);
        if (current.themeTitle) metadataParts.push(current.themeTitle);
        if ((current.type === 'image' || current.type === 'video') && current.name) {
            metadataParts.push(current.name);
        }
        if (current.exifDate) metadataParts.push(current.exifDate);
        const durLabel = formatDurationShort(current.durationSec, effectiveLang);
        if (durLabel) metadataParts.push(durLabel);
        if (snapshot?.slideCounterLabel) metadataParts.push(snapshot.slideCounterLabel);
    }

    const remainingParts = (snapshot?.overallProgressLabel || '').split(' · ').filter(Boolean);
    const remainingText = remainingParts.length > 1 ? remainingParts.slice(1).join(' · ') : '';

    let beamerStateText = '';
    if (snapshot?.isStarted) {
        if (snapshot.testPatternOpen) beamerStateText = p.beamerTestPattern;
        else if (snapshot.overviewOpen) beamerStateText = p.beamerOverview;
        else if (snapshot.isBlackout) beamerStateText = p.beamerBlackout;
        else if (snapshot.isPlaying) beamerStateText = p.beamerLive;
        else beamerStateText = p.beamerPaused;
    }

    const activeNotice: PresenterNotice | null =
        snapshot?.notice && snapshot.notice.id !== dismissedNoticeId ? snapshot.notice : null;

    return (
        <div className="h-screen w-screen bg-[#09090b] text-[#f4f4f5] flex flex-col overflow-hidden">
            {/* Clean 1-row console header */}
            <header className="px-4 md:px-6 h-12 border-b border-[#2a2a30] bg-[#0e0e11] flex items-center justify-between gap-4 shrink-0">
                <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                    SnapShow
                </span>

                <div className="flex items-center gap-3 text-xs sm:text-sm text-[#a1a1aa] tabular-nums min-w-0">
                    {beamerStateText && (
                        <span
                            className={`hidden md:inline whitespace-nowrap shrink-0 ${
                                snapshot?.testPatternOpen ||
                                snapshot?.overviewOpen ||
                                snapshot?.isBlackout
                                    ? 'text-[#fb923c] font-medium'
                                    : 'text-[#d4d4dc]'
                            }`}
                        >
                            {beamerStateText}
                        </span>
                    )}
                    {beamerStateText && snapshot?.slideCounterLabel && (
                        <span aria-hidden="true" className="hidden md:inline text-[#3f3f46]">
                            ·
                        </span>
                    )}
                    {snapshot?.isStarted && snapshot.slideCounterLabel && (
                        <span className="hidden sm:inline truncate">
                            {snapshot.slideCounterLabel}
                        </span>
                    )}
                    {snapshot?.isStarted && remainingText && (
                        <>
                            <span aria-hidden="true" className="hidden sm:inline text-[#3f3f46]">
                                ·
                            </span>
                            <span className="hidden sm:inline truncate">{remainingText}</span>
                        </>
                    )}
                    <span className="font-mono text-sm sm:text-base font-semibold text-[#f4f4f5] whitespace-nowrap shrink-0 pl-1">
                        {clockText}
                    </span>
                </div>
            </header>

            {activeNotice && (
                <div
                    role="status"
                    className={`px-4 md:px-6 py-2 border-b flex items-center justify-between gap-3 text-xs shrink-0 ${
                        activeNotice.kind === 'warning'
                            ? 'bg-[#78350f]/30 border-[#f59e0b]/35 text-[#fde68a]'
                            : 'bg-[#1b1b20] border-[#2a2a30] text-[#e4e4e7]'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        {activeNotice.kind === 'warning' ? (
                            <WarningIcon size={15} weight="duotone" className="shrink-0 text-[#fbbf24]" />
                        ) : (
                            <InfoIcon size={15} weight="duotone" className="shrink-0 text-[#fb923c]" />
                        )}
                        <span className="truncate">{activeNotice.message}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedNoticeId(activeNotice.id)}
                        aria-label={msgs.common.close}
                        className="w-6 h-6 rounded inline-flex items-center justify-center hover:bg-white/10 shrink-0 cursor-pointer"
                    >
                        <XIcon size={13} weight="bold" />
                    </button>
                </div>
            )}

            {!supported ? (
                <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-3">
                    <h1 className="text-xl font-semibold text-white">{p.unsupportedTitle}</h1>
                    <p className="text-sm text-[#a1a1aa] max-w-md leading-relaxed">
                        {p.unsupportedDesc}
                    </p>
                </main>
            ) : !snapshot ? (
                <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-4">
                    <h1 className="text-xl font-semibold text-white">{p.waitingTitle}</h1>
                    <p className="text-sm text-[#a1a1aa] max-w-md leading-relaxed">
                        {p.waitingDesc}
                    </p>
                    <a
                        href={getMainAppHref()}
                        className="mt-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] transition-colors whitespace-nowrap"
                    >
                        <ArrowSquareOutIcon size={16} weight="duotone" className="text-[#f97316]" />
                        <span>{p.openMainApp}</span>
                    </a>
                </main>
            ) : !snapshot.isStarted || !current ? (
                <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-4">
                    <h1 className="text-xl font-semibold text-white">{p.readyTitle}</h1>
                    <p className="text-sm text-[#a1a1aa] max-w-md leading-relaxed">
                        {p.readyDesc}
                    </p>
                    <p className="text-xs text-[#7c7c86]">{p.readyTestPatternHint}</p>
                    <button
                        type="button"
                        aria-pressed={snapshot.testPatternOpen}
                        onClick={() => sendCommand({ type: 'toggleTestPattern' })}
                        className={`h-10 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            snapshot.testPatternOpen
                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#f4f4f5]'
                        }`}
                    >
                        <GridFourIcon size={17} weight="duotone" />
                        <span>
                            {snapshot.testPatternOpen ? p.testPatternActive : p.testPattern}
                        </span>
                    </button>
                </main>
            ) : (
                <div className="flex-1 flex flex-col min-h-0">
                    {/* Scrollable studio deck */}
                    <main className="flex-1 min-h-0 overflow-y-auto setup-scroll px-4 md:px-6 py-4 flex flex-col lg:grid lg:grid-cols-[minmax(0,1.95fr)_minmax(290px,1fr)] gap-5 items-stretch">
                        {/* Left column: live projector preview + curation + remote view controls */}
                        <section className="w-full flex flex-col gap-3 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-xs text-[#8e8e98]">
                                <span className="font-medium text-[#d4d4dc]">{p.currentLabel}</span>
                                <div className="flex items-center gap-3 tabular-nums">
                                    {snapshot.isStandby && (
                                        <span className="text-[#fbbf24]">{p.standbyNote}</span>
                                    )}
                                    {snapshot.showEnded && (
                                        <span className="text-[#fbbf24]">{p.showEnded}</span>
                                    )}
                                </div>
                            </div>

                            <div className="relative w-full aspect-video max-h-[48vh] rounded-lg overflow-hidden bg-[#141416] border border-[#2a2a30]">
                                <SlidePreviewFrame
                                    slide={current}
                                    snapshot={snapshot}
                                    isPlaying={snapshot.isPlaying}
                                />

                                {snapshot.isBlackout && (
                                    <div className="absolute inset-0 bg-black/82 flex flex-col items-center justify-center gap-2 text-[#fb923c]">
                                        <EyeSlashIcon size={30} weight="duotone" />
                                        <span className="text-sm font-semibold">
                                            {p.blackoutOverlay}
                                        </span>
                                    </div>
                                )}

                                {!snapshot.isBlackout && snapshot.testPatternOpen && (
                                    <div className="absolute inset-0 bg-black/78 flex flex-col items-center justify-center gap-2.5 text-[#f4f4f5]">
                                        <GridFourIcon size={30} weight="duotone" className="text-[#fb923c]" />
                                        <span className="text-sm font-semibold">
                                            {p.testPatternOverlay}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => sendCommand({ type: 'toggleTestPattern' })}
                                            className="h-9 px-3.5 rounded-md text-xs font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] transition-colors cursor-pointer"
                                        >
                                            {p.testPatternActive}
                                        </button>
                                    </div>
                                )}

                                {!snapshot.isBlackout &&
                                    !snapshot.testPatternOpen &&
                                    snapshot.overviewOpen && (
                                        <div className="absolute inset-0 bg-black/76 flex flex-col items-center justify-center gap-2.5 text-[#f4f4f5]">
                                            <SquaresFourIcon
                                                size={30}
                                                weight="duotone"
                                                className="text-[#fb923c]"
                                            />
                                            <span className="text-sm font-semibold">
                                                {p.overviewOverlay}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => sendCommand({ type: 'toggleOverview' })}
                                                className="h-9 px-3.5 rounded-md text-xs font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] transition-colors cursor-pointer"
                                            >
                                                {p.overviewActive}
                                            </button>
                                        </div>
                                    )}

                                {!snapshot.isBlackout &&
                                    !snapshot.testPatternOpen &&
                                    !snapshot.overviewOpen &&
                                    snapshot.setupOpen && (
                                        <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center gap-2 text-[#e4e4e7]">
                                            <SlidersHorizontalIcon
                                                size={28}
                                                weight="duotone"
                                                className="text-[#fb923c]"
                                            />
                                            <span className="text-sm font-semibold">
                                                {p.setupOverlay}
                                            </span>
                                        </div>
                                    )}
                            </div>

                            {metadataParts.length > 0 && (
                                <p className="text-xs text-[#a1a1aa] tabular-nums leading-relaxed break-words">
                                    {metadataParts.join(' · ')}
                                </p>
                            )}

                            {snapshot.canCurateCurrent && current && (
                                <div className="flex items-center gap-2">
                                    <label
                                        htmlFor="presenter-caption-input"
                                        className="text-xs text-[#7c7c86] whitespace-nowrap shrink-0"
                                    >
                                        {msgs.captions.label}
                                    </label>
                                    <input
                                        id="presenter-caption-input"
                                        type="text"
                                        value={captionDraft}
                                        placeholder={msgs.captions.placeholder}
                                        onChange={(e) => handleCaptionChange(e.target.value)}
                                        onBlur={flushCaptionDraft}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                flushCaptionDraft();
                                                e.currentTarget.blur();
                                            } else if (e.key === 'Escape') {
                                                e.preventDefault();
                                                if (captionDebounceRef.current !== null) {
                                                    window.clearTimeout(captionDebounceRef.current);
                                                    captionDebounceRef.current = null;
                                                }
                                                captionDirtyRef.current = false;
                                                setCaptionDraft(savedCurrentCaption);
                                                e.currentTarget.blur();
                                            }
                                        }}
                                        className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#141416] border border-[#2a2a30] focus:border-[#f97316] focus:outline-none text-xs text-[#f4f4f5] placeholder:text-[#63636e]"
                                    />
                                </div>
                            )}

                            {/* Direct action console bar: curation + remote projector controls */}
                            <div className="pt-2 border-t border-[#2a2a30] flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs text-[#7c7c86] mr-0.5 whitespace-nowrap">
                                        {p.currentActionsLabel}
                                    </span>

                                    <button
                                        type="button"
                                        disabled={!snapshot.canFavoriteCurrent}
                                        aria-pressed={snapshot.isCurrentFavorite}
                                        onClick={() => sendCommand({ type: 'toggleFavoriteCurrent' })}
                                        title={`${p.favorite} (L)`}
                                        className={`h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${
                                            snapshot.isCurrentFavorite
                                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                                        }`}
                                    >
                                        <StarIcon
                                            size={15}
                                            weight={snapshot.isCurrentFavorite ? 'fill' : 'duotone'}
                                        />
                                        <span>
                                            {snapshot.isCurrentFavorite
                                                ? p.favoriteActive
                                                : p.favorite}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={!snapshot.canCurateCurrent}
                                        onClick={() =>
                                            sendCommand({ type: 'rotateCurrentSlide', delta: 90 })
                                        }
                                        title={`${p.rotate} (R)`}
                                        className="h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                                    >
                                        <ArrowClockwiseIcon size={15} weight="duotone" />
                                        <span>{p.rotate}</span>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={!snapshot.canCurateCurrent}
                                        onClick={() => sendCommand({ type: 'hideCurrentSlide' })}
                                        title={`${p.hide} (H)`}
                                        className="h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium bg-[#1b1b20] hover:bg-[#7f1d1d]/35 border border-[#2a2a30] hover:border-[#f87171]/40 text-[#fca5a5] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                                    >
                                        <ProhibitIcon size={15} weight="duotone" />
                                        <span>{p.hide}</span>
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs text-[#7c7c86] mr-0.5 whitespace-nowrap">
                                        {p.remoteViewLabel}
                                    </span>

                                    <button
                                        type="button"
                                        aria-pressed={snapshot.overviewOpen}
                                        onClick={() => sendCommand({ type: 'toggleOverview' })}
                                        title={`${p.overview} (G)`}
                                        className={`h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                            snapshot.overviewOpen
                                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                                        }`}
                                    >
                                        <SquaresFourIcon size={15} weight="duotone" />
                                        <span>
                                            {snapshot.overviewOpen
                                                ? p.overviewActive
                                                : p.overview}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        aria-pressed={snapshot.testPatternOpen}
                                        onClick={() => sendCommand({ type: 'toggleTestPattern' })}
                                        className={`h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                            snapshot.testPatternOpen
                                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                                        }`}
                                    >
                                        <GridFourIcon size={15} weight="duotone" />
                                        <span>
                                            {snapshot.testPatternOpen
                                                ? p.testPatternActive
                                                : p.testPattern}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        aria-pressed={snapshot.isFullscreen}
                                        onClick={() => sendCommand({ type: 'toggleFullscreen' })}
                                        title={`${p.fullscreen} (F)`}
                                        className={`h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                            snapshot.isFullscreen
                                                ? 'bg-[#f97316]/18 border-[#f97316]/55 text-[#fb923c]'
                                                : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                                        }`}
                                    >
                                        {snapshot.isFullscreen ? (
                                            <CornersInIcon size={15} weight="duotone" />
                                        ) : (
                                            <CornersOutIcon size={15} weight="duotone" />
                                        )}
                                        <span>
                                            {snapshot.isFullscreen
                                                ? p.exitFullscreen
                                                : p.fullscreen}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </section>

                        {/* Right column: up-next preview + editable presenter notes */}
                        <aside className="w-full flex flex-col gap-3 min-w-0 lg:border-l lg:border-[#2a2a30] lg:pl-5">
                            <div className="text-xs font-medium text-[#d4d4dc]">{p.nextLabel}</div>
                            {next ? (
                                <>
                                    <div className="w-full aspect-video rounded-lg overflow-hidden bg-[#141416] border border-[#2a2a30] shrink-0">
                                        <SlidePreviewFrame
                                            slide={next}
                                            snapshot={snapshot}
                                            isPlaying={false}
                                            compact
                                        />
                                    </div>
                                    <div className="flex flex-col gap-0.5 min-w-0 shrink-0">
                                        <span className="text-sm font-medium text-[#e4e4e7] truncate">
                                            {getSlideHeading(next)}
                                        </span>
                                        {next.themeTitle && next.type !== 'title' && (
                                            <span className="text-xs text-[#8e8e98] truncate">
                                                {next.themeTitle}
                                            </span>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="w-full aspect-video rounded-lg bg-[#141416] border border-[#2a2a30] flex items-center justify-center px-4 text-center text-sm text-[#7c7c86] shrink-0">
                                    {p.endOfShow}
                                </div>
                            )}

                            <PresenterNotesEditor
                                slideKey={current.slideKey}
                                savedNote={outline.presenterNotes[current.slideKey] ?? ''}
                                hasAnyNotes={Object.keys(outline.presenterNotes).length > 0}
                                labels={p}
                                cancelLabel={msgs.common.cancel}
                                onSaveNote={handleSaveNote}
                                onImportMarkdown={(markdown, mode) =>
                                    sendCommand({ type: 'importNotesMarkdown', markdown, mode })
                                }
                                onExportNotes={() => sendCommand({ type: 'exportNotes' })}
                            />
                        </aside>
                    </main>

                    {/* Directly visible chapter & slide jump console */}
                    {outline.outlineSlides.length > 0 && (
                        <PresenterSlideStrip
                            outlineSlides={outline.outlineSlides}
                            chapters={outline.chapters}
                            currentIndex={snapshot.currentIndex}
                            labels={p}
                            onSelectSlide={(index) => sendCommand({ type: 'goToSlide', index })}
                        />
                    )}

                    {/* Full transport & audio deck */}
                    <PresenterTransportDock
                        snapshot={snapshot}
                        labels={p}
                        onCommand={sendCommand}
                        onPrimaryAction={triggerPrimaryAction}
                    />
                </div>
            )}
        </div>
    );
}
