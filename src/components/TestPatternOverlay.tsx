import { useEffect } from 'react';
import { XIcon } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';

interface TestPatternOverlayProps {
    open: boolean;
    safeAreaPct: number;
    brightnessPct: number;
    contrastPct: number;
    onClose: () => void;
}

const GRAY_STEPS = [
    { label: '0', hex: '#000000', text: '#a1a1aa' },
    { label: '10', hex: '#1a1a1a', text: '#a1a1aa' },
    { label: '20', hex: '#333333', text: '#d4d4d8' },
    { label: '30', hex: '#4d4d4d', text: '#e4e4e7' },
    { label: '40', hex: '#666666', text: '#ffffff' },
    { label: '50', hex: '#808080', text: '#09090b' },
    { label: '60', hex: '#999999', text: '#09090b' },
    { label: '70', hex: '#b3b3b3', text: '#09090b' },
    { label: '80', hex: '#cccccc', text: '#09090b' },
    { label: '90', hex: '#e6e6e6', text: '#09090b' },
    { label: '100', hex: '#ffffff', text: '#09090b' },
];

const COLOR_BARS = [
    '#e4e4e7',
    '#facc15',
    '#22d3ee',
    '#4ade80',
    '#e879f9',
    '#f87171',
    '#60a5fa',
];

export function TestPatternOverlay({
    open,
    safeAreaPct,
    brightnessPct,
    contrastPct,
    onClose,
}: TestPatternOverlayProps) {
    const { m, fmt } = useI18n();
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [open, onClose]);

    if (!open) return null;

    const filterStyle =
        brightnessPct !== 100 || contrastPct !== 100
            ? { filter: `brightness(${brightnessPct}%) contrast(${contrastPct}%)` }
            : undefined;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={m.testPattern.ariaLabel}
            onClick={onClose}
            className="fixed inset-0 z-[80] bg-black overflow-hidden select-none cursor-pointer"
        >
            {/* Calibrated surface receiving live brightness & contrast */}
            <div className="relative w-full h-full bg-[#111114]" style={filterStyle}>
                {/* Subtle focus & geometry grid */}
                <svg
                    viewBox="0 0 1600 900"
                    preserveAspectRatio="xMidYMid slice"
                    aria-hidden="true"
                    className="w-full h-full block"
                >
                    <defs>
                        <pattern id="snapshow-grid" width="80" height="80" patternUnits="userSpaceOnUse">
                            <path
                                d="M 80 0 L 0 0 0 80"
                                fill="none"
                                stroke="#2c2c34"
                                strokeWidth="1"
                            />
                        </pattern>
                        <pattern id="snapshow-fine-grid" width="16" height="16" patternUnits="userSpaceOnUse">
                            <path
                                d="M 16 0 L 0 0 0 16"
                                fill="none"
                                stroke="#3f3f4a"
                                strokeWidth="0.75"
                            />
                        </pattern>
                    </defs>

                    <rect width="1600" height="900" fill="url(#snapshow-grid)" />

                    {/* Outer screen edge border */}
                    <rect
                        x="2"
                        y="2"
                        width="1596"
                        height="896"
                        fill="none"
                        stroke="#f4f4f5"
                        strokeWidth="4"
                    />

                    {/* Fine focus grids in all four corners */}
                    <rect x="40" y="40" width="144" height="144" fill="url(#snapshow-fine-grid)" stroke="#71717a" strokeWidth="1.5" />
                    <rect x="1416" y="40" width="144" height="144" fill="url(#snapshow-fine-grid)" stroke="#71717a" strokeWidth="1.5" />
                    <rect x="40" y="716" width="144" height="144" fill="url(#snapshow-fine-grid)" stroke="#71717a" strokeWidth="1.5" />
                    <rect x="1416" y="716" width="144" height="144" fill="url(#snapshow-fine-grid)" stroke="#71717a" strokeWidth="1.5" />

                    {/* Aspect ratio circles */}
                    <circle cx="800" cy="450" r="320" fill="none" stroke="#e4e4e7" strokeWidth="2.5" />
                    <circle cx="800" cy="450" r="180" fill="none" stroke="#71717a" strokeWidth="1.5" />
                    <circle cx="800" cy="450" r="12" fill="#f97316" />

                    {/* Center crosshairs */}
                    <line x1="0" y1="450" x2="1600" y2="450" stroke="#a1a1aa" strokeWidth="1.5" />
                    <line x1="800" y1="0" x2="800" y2="900" stroke="#a1a1aa" strokeWidth="1.5" />

                    {/* Corner diagonal tick marks */}
                    <line x1="0" y1="0" x2="110" y2="110" stroke="#e4e4e7" strokeWidth="2" />
                    <line x1="1600" y1="0" x2="1490" y2="110" stroke="#e4e4e7" strokeWidth="2" />
                    <line x1="0" y1="900" x2="110" y2="790" stroke="#e4e4e7" strokeWidth="2" />
                    <line x1="1600" y1="900" x2="1490" y2="790" stroke="#e4e4e7" strokeWidth="2" />
                </svg>

                {/* Live Overscan / Safe-area preview frame */}
                {safeAreaPct > 0 && (
                    <div
                        aria-hidden="true"
                        style={{ inset: `${safeAreaPct}%` }}
                        className="absolute border-2 border-dashed border-[#f97316] pointer-events-none"
                    >
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[11px] font-medium text-[#fb923c] tabular-nums">
                            {fmt(m.testPattern.safeMargin, { pct: safeAreaPct })}
                        </span>
                    </div>
                )}

                {/* Center grayscale & color bars for contrast/brightness check */}
                <div className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 px-6">
                    <div className="w-[min(86vw,760px)] rounded-lg overflow-hidden border border-white/25 shadow-2xl">
                        <div className="grid grid-cols-11 h-12 md:h-16">
                            {GRAY_STEPS.map((step) => (
                                <div
                                    key={step.label}
                                    style={{ backgroundColor: step.hex, color: step.text }}
                                    className="flex items-end justify-center pb-1 text-[10px] font-semibold tabular-nums"
                                >
                                    {step.label}
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-7 h-5 md:h-6">
                            {COLOR_BARS.map((hex) => (
                                <div key={hex} style={{ backgroundColor: hex }} />
                            ))}
                        </div>
                    </div>

                    <div className="px-4 py-1.5 rounded-lg bg-black/80 border border-white/15 text-xs md:text-sm text-[#e4e4e7] tabular-nums flex items-center gap-3">
                        <span className="font-semibold text-white">{m.testPattern.title}</span>
                        <span className="text-[#52525b]">·</span>
                        <span>{fmt(m.testPattern.marginShort, { pct: safeAreaPct })}</span>
                        <span className="text-[#52525b]">·</span>
                        <span>{fmt(m.testPattern.brightnessShort, { pct: brightnessPct })}</span>
                        <span className="text-[#52525b]">·</span>
                        <span>{fmt(m.testPattern.contrastShort, { pct: contrastPct })}</span>
                    </div>
                </div>
            </div>

            {/* Always-accessible close trigger */}
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                }}
                aria-label={m.testPattern.closeAria}
                className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] h-10 px-3.5 rounded-xl bg-black/80 hover:bg-[#1b1b20] border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
                <XIcon size={16} weight="duotone" />
                <span>{m.testPattern.closeButton}</span>
            </button>
        </div>
    );
}
