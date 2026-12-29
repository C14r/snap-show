import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ArrowCounterClockwiseIcon,
    ArrowSquareOutIcon,
    CaretLeftIcon,
    CaretRightIcon,
    EyeSlashIcon,
    ImageIcon,
    PauseIcon,
    PlayIcon,
} from '@phosphor-icons/react';
import { formatMediaCountForLang, getMessages, useI18n } from '@/i18n';
import { getTitleFontConfig } from '@/utils/designPresets';
import {
    PRESENTER_CHANNEL_NAME,
    PresenterCommand,
    PresenterMessage,
    PresenterSlidePreview,
    PresenterSnapshot,
    getMainAppHref,
    isPresenterChannelSupported,
} from '@/utils/presenterChannel';

function formatClock(date: Date, lang: 'de' | 'en'): string {
    return date.toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
}

interface SlidePreviewFrameProps {
    slide: PresenterSlidePreview;
    snapshot: PresenterSnapshot;
    isPlaying: boolean;
    compact?: boolean;
}

function SlidePreviewFrame({
    slide,
    snapshot,
    isPlaying,
    compact = false,
}: SlidePreviewFrameProps) {
    const [imgFailed, setImgFailed] = useState(false);
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        setImgFailed(false);
    }, [slide.slideKey, slide.url]);

    useEffect(() => {
        if (slide.type !== 'video') return;
        const el = videoRef.current;
        if (!el) return;
        el.muted = true;
        if (!compact && isPlaying) {
            el.play().catch(() => {});
        } else {
            el.pause();
        }
    }, [slide.type, slide.slideKey, compact, isPlaying]);

    if (slide.type === 'intro' || slide.type === 'title' || slide.type === 'outro') {
        const fontCfg = getTitleFontConfig(snapshot.titleFont);
        const subtitleText =
            slide.type === 'title'
                ? formatMediaCountForLang(slide.photoCount ?? 0, slide.videoCount ?? 0, snapshot.lang)
                : slide.subtitle || '';

        return (
            <div className="relative w-full h-full bg-[#09090b] flex flex-col items-center justify-center text-center px-[8%] overflow-hidden">
                {snapshot.titleStyle === 'background' && slide.bgUrl && (
                    <>
                        <div
                            className="absolute -inset-6 bg-cover bg-center blur-[16px] brightness-[0.28] scale-110"
                            style={{ backgroundImage: `url("${slide.bgUrl}")` }}
                        />
                        <div
                            className="absolute inset-0"
                            style={{
                                background:
                                    'radial-gradient(circle at center, rgba(9,9,11,0.3) 0%, rgba(9,9,11,0.88) 100%)',
                            }}
                        />
                    </>
                )}
                <div className="relative z-10 flex flex-col items-center gap-2 max-w-[90%]">
                    {snapshot.titleStyle === 'accent' && (
                        <span
                            aria-hidden="true"
                            className={`${compact ? 'w-6 h-[2px]' : 'w-12 h-[3px]'} rounded-full`}
                            style={{ backgroundColor: snapshot.titleColors.accentColor }}
                        />
                    )}
                    <div
                        className={`font-bold leading-tight text-balance ${
                            compact ? 'text-base sm:text-lg' : 'text-2xl sm:text-4xl'
                        }`}
                        style={{
                            color: snapshot.titleColors.textColor,
                            fontFamily: fontCfg.family,
                            letterSpacing: fontCfg.letterSpacing,
                            fontWeight: fontCfg.fontWeight,
                        }}
                    >
                        {slide.title || slide.themeTitle}
                    </div>
                    {subtitleText && (
                        <div
                            className={`text-[#a1a1aa] leading-snug ${
                                compact ? 'text-xs line-clamp-1' : 'text-sm sm:text-base line-clamp-2'
                            }`}
                        >
                            {subtitleText}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    const rotation = slide.rotation;
    const isQuarterTurn = rotation === 90 || rotation === 270;
    const mediaClass = isQuarterTurn
        ? 'max-w-[56.25%] max-h-[177.77%] w-auto h-auto object-contain'
        : 'max-w-full max-h-full w-auto h-auto object-contain';
    const rotationStyle: React.CSSProperties | undefined =
        rotation !== 0 ? { transform: `rotate(${rotation}deg)` } : undefined;

    if (!slide.url || imgFailed) {
        return (
            <div className="w-full h-full bg-[#111114] flex flex-col items-center justify-center gap-2 text-[#52525b]">
                <ImageIcon size={compact ? 22 : 34} weight="duotone" />
                {slide.name && !compact && (
                    <span className="text-xs text-[#7c7c86] px-4 truncate max-w-full">
                        {slide.name}
                    </span>
                )}
            </div>
        );
    }

    if (slide.type === 'video') {
        return (
            <div className="w-full h-full bg-[#09090b] flex items-center justify-center overflow-hidden">
                <video
                    ref={videoRef}
                    src={slide.url}
                    muted
                    playsInline
                    preload="metadata"
                    onError={() => setImgFailed(true)}
                    className={mediaClass}
                    style={rotationStyle}
                />
            </div>
        );
    }

    return (
        <div className="w-full h-full bg-[#09090b] flex items-center justify-center overflow-hidden">
            <img
                src={slide.url}
                alt={slide.name || slide.themeTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={mediaClass}
                style={rotationStyle}
            />
        </div>
    );
}

export function PresenterView() {
    const { lang: fallbackLang } = useI18n();
    const supported = isPresenterChannelSupported();
    const channelRef = useRef<BroadcastChannel | null>(null);

    const [snapshot, setSnapshot] = useState<PresenterSnapshot | null>(null);
    const [now, setNow] = useState<Date>(() => new Date());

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

    useEffect(() => {
        if (!supported) return;

        const channel = new BroadcastChannel(PRESENTER_CHANNEL_NAME);
        channelRef.current = channel;

        const handleMessage = (event: MessageEvent<PresenterMessage>) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'STATE') {
                setSnapshot(data.payload);
            } else if (data.type === 'DISCONNECT') {
                setSnapshot(null);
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

    // Keyboard shortcuts mirroring main stage controls
    useEffect(() => {
        if (!snapshot?.isStarted) return;

        const onKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            if (e.key === ' ') {
                e.preventDefault();
                if (snapshot.isBlackout) {
                    sendCommand('toggleBlackout');
                } else if (snapshot.showEnded) {
                    sendCommand('restart');
                } else {
                    sendCommand('togglePlay');
                }
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                sendCommand('next');
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                sendCommand('prev');
            } else if (e.key === 'b' || e.key === 'B') {
                e.preventDefault();
                sendCommand('toggleBlackout');
            } else if (e.key === 'Escape' && snapshot.isBlackout) {
                e.preventDefault();
                sendCommand('toggleBlackout');
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [sendCommand, snapshot]);

    const clockText = formatClock(now, effectiveLang);
    const current = snapshot?.currentSlide ?? null;
    const next = snapshot?.nextSlide ?? null;

    const getSlideHeading = (slide: PresenterSlidePreview | null): string => {
        if (!slide) return '';
        if (slide.type === 'intro') return slide.title || p.introLabel;
        if (slide.type === 'outro') return slide.title || p.outroLabel;
        if (slide.type === 'title') return slide.title || slide.themeTitle || p.chapterLabel;
        return slide.name || slide.themeTitle || p.slideFallback;
    };

    // Build unboxed metadata line directly under current slide preview:
    // Chapter · Filename · EXIF Date · Slide Counter
    const metadataParts: string[] = [];
    if (current) {
        if (current.themeTitle) metadataParts.push(current.themeTitle);
        if ((current.type === 'image' || current.type === 'video') && current.name) {
            metadataParts.push(current.name);
        }
        if (current.exifDate) metadataParts.push(current.exifDate);
        if (snapshot?.slideCounterLabel) metadataParts.push(snapshot.slideCounterLabel);
    }

    const remainingParts = (snapshot?.overallProgressLabel || '').split(' · ').filter(Boolean);
    const remainingText = remainingParts.length > 1 ? remainingParts.slice(1).join(' · ') : '';

    return (
        <div className="min-h-screen w-screen bg-[#09090b] text-[#f4f4f5] flex flex-col">
            {/* Compact Top Bar */}
            <header className="px-5 md:px-7 py-3.5 border-b border-[#2a2a30] flex items-center justify-between gap-4 shrink-0">
                <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                    SnapShow
                </span>

                <div className="flex items-center gap-4 text-sm text-[#a1a1aa] tabular-nums min-w-0">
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
                    <span className="font-mono text-base font-semibold text-[#f4f4f5] whitespace-nowrap shrink-0">
                        {clockText}
                    </span>
                </div>
            </header>

            {/* Body */}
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
                <main className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 gap-3">
                    <h1 className="text-xl font-semibold text-white">{p.readyTitle}</h1>
                    <p className="text-sm text-[#a1a1aa] max-w-md leading-relaxed">
                        {p.readyDesc}
                    </p>
                </main>
            ) : (
                <>
                    <main className="flex-1 px-5 md:px-7 py-5 md:py-6 flex flex-col lg:grid lg:grid-cols-[minmax(0,2.15fr)_minmax(240px,1fr)] gap-6 items-start min-h-0 overflow-y-auto">
                        {/* Left: Current Slide Preview + Metadata */}
                        <section className="w-full flex flex-col gap-3 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-xs text-[#8e8e98]">
                                <span className="font-medium text-[#d4d4dc]">{p.currentLabel}</span>
                                {snapshot.isStandby && (
                                    <span className="text-[#fbbf24]">{p.standbyNote}</span>
                                )}
                                {snapshot.showEnded && (
                                    <span className="text-[#fbbf24]">{p.showEnded}</span>
                                )}
                            </div>

                            <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-[#141416] border border-[#2a2a30]">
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
                            </div>

                            {/* Confirmed metadata strip: Chapter · Filename · EXIF Date · Slide Counter */}
                            {metadataParts.length > 0 && (
                                <p className="text-xs sm:text-sm text-[#a1a1aa] tabular-nums leading-relaxed break-words">
                                    {metadataParts.join(' · ')}
                                </p>
                            )}
                        </section>

                        {/* Right: Next Slide Preview */}
                        <aside className="w-full flex flex-col gap-3 min-w-0">
                            <div className="text-xs font-medium text-[#a1a1aa]">{p.nextLabel}</div>
                            {next ? (
                                <>
                                    <div className="w-full aspect-video rounded-xl overflow-hidden bg-[#141416] border border-[#2a2a30]">
                                        <SlidePreviewFrame
                                            slide={next}
                                            snapshot={snapshot}
                                            isPlaying={false}
                                            compact
                                        />
                                    </div>
                                    <div className="flex flex-col gap-0.5 min-w-0">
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
                                <div className="w-full aspect-video rounded-xl bg-[#141416] border border-[#2a2a30] flex items-center justify-center px-4 text-center text-sm text-[#7c7c86]">
                                    {p.endOfShow}
                                </div>
                            )}
                        </aside>
                    </main>

                    {/* Bottom Control Dock */}
                    <footer className="border-t border-[#2a2a30] bg-[#111113] shrink-0">
                        {/* Dual progress track: current slide + overall show */}
                        <div className="flex flex-col">
                            <div className="h-[3px] w-full bg-[#1b1b20] overflow-hidden">
                                <div
                                    className="h-full bg-[#f97316] transition-[width] duration-150"
                                    style={{
                                        width: `${Math.max(0, Math.min(100, snapshot.progressPct))}%`,
                                    }}
                                />
                            </div>
                            <div className="h-[2px] w-full bg-[#141416] overflow-hidden">
                                <div
                                    className="h-full bg-[#f97316]/45 transition-[width] duration-200"
                                    style={{
                                        width: `${Math.max(0, Math.min(100, snapshot.overallProgressPct))}%`,
                                    }}
                                />
                            </div>
                        </div>

                        <div className="px-5 md:px-7 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-2.5 flex-wrap justify-center">
                                <button
                                    type="button"
                                    onClick={() => sendCommand('prev')}
                                    className="h-11 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#f4f4f5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    <CaretLeftIcon size={18} weight="duotone" />
                                    <span>{p.prev}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        if (snapshot.isBlackout) sendCommand('toggleBlackout');
                                        else if (snapshot.showEnded) sendCommand('restart');
                                        else sendCommand('togglePlay');
                                    }}
                                    className="h-11 px-6 rounded-lg inline-flex items-center gap-2 text-sm font-semibold bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    {snapshot.showEnded ? (
                                        <>
                                            <ArrowCounterClockwiseIcon size={18} weight="duotone" />
                                            <span>{p.restart}</span>
                                        </>
                                    ) : snapshot.isPlaying && !snapshot.isBlackout ? (
                                        <>
                                            <PauseIcon size={18} weight="duotone" />
                                            <span>{p.pause}</span>
                                        </>
                                    ) : (
                                        <>
                                            <PlayIcon size={18} weight="duotone" />
                                            <span>{p.play}</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => sendCommand('next')}
                                    className="h-11 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#f4f4f5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    <span>{p.next}</span>
                                    <CaretRightIcon size={18} weight="duotone" />
                                </button>

                                <button
                                    type="button"
                                    aria-pressed={snapshot.isBlackout}
                                    onClick={() => sendCommand('toggleBlackout')}
                                    className={`h-11 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                        snapshot.isBlackout
                                            ? 'bg-[#f97316]/18 border-[#f97316]/50 text-[#fb923c]'
                                            : 'bg-[#1b1b20] hover:bg-[#27272e] border-[#2a2a30] text-[#e4e4e7]'
                                    }`}
                                >
                                    <EyeSlashIcon size={18} weight="duotone" />
                                    <span>{snapshot.isBlackout ? p.blackoutActive : p.blackout}</span>
                                </button>
                            </div>

                            <span className="hidden md:inline text-xs text-[#7c7c86] whitespace-nowrap">
                                {p.shortcutsHint}
                            </span>
                        </div>
                    </footer>
                </>
            )}
        </div>
    );
}
