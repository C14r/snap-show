import { ReactNode } from 'react';
import { CheckCircleIcon, CheckIcon } from '@phosphor-icons/react';
import { Lang, translateColorName } from '@/i18n';

interface ColorSwatch {
    token: string;
    name: string;
    hex: string;
}

interface ColorSwatchGroupProps {
    label: string;
    ariaTemplate: string;
    swatches: ColorSwatch[];
    activeHex: string;
    ringColorClass: string;
    bordered?: boolean;
    lang: Lang;
    fmt: (template: string, params?: Record<string, string | number>) => string;
    onSelect: (hex: string) => void;
}

export function ColorSwatchGroup({
    label,
    ariaTemplate,
    swatches,
    activeHex,
    ringColorClass,
    bordered = false,
    lang,
    fmt,
    onSelect,
}: ColorSwatchGroupProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-[#8e8e98]">{label}</span>
            <div className="flex items-center gap-1.5 flex-wrap" role="radiogroup" aria-label={label}>
                {swatches.map((swatch) => {
                    const selected = activeHex.toLowerCase() === swatch.hex.toLowerCase();
                    const swatchLabel = translateColorName(swatch.token, swatch.name, lang);
                    return (
                        <button
                            key={swatch.token}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={fmt(ariaTemplate, { name: swatchLabel })}
                            title={swatchLabel}
                            onClick={() => onSelect(swatch.hex)}
                            style={{ backgroundColor: swatch.hex }}
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-transform cursor-pointer ${
                                bordered ? 'border border-white/15' : ''
                            } ${
                                selected
                                    ? `ring-2 ${ringColorClass} ring-offset-2 ring-offset-[#1b1b20] scale-105`
                                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                            }`}
                        >
                            {selected && (
                                <CheckIcon size={12} weight="bold" className="text-[#09090b]" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

interface PresetCardProps {
    name: string;
    isActive: boolean;
    onSelect: () => void;
    preview: ReactNode;
}

export function PresetCard({ name, isActive, onSelect, preview }: PresetCardProps) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={isActive}
            className={`p-2 rounded-lg border flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                isActive
                    ? 'border-[#f97316] bg-[#231d19]'
                    : 'border-[#2a2a30] bg-[#141416] hover:border-[#3c3c46]'
            }`}
        >
            {preview}
            <div className="flex items-center justify-between gap-1 min-w-0">
                <span className="text-xs font-medium text-[#f4f4f5] truncate">{name}</span>
                {isActive && (
                    <CheckCircleIcon
                        size={13}
                        weight="duotone"
                        className="text-[#f97316] shrink-0"
                    />
                )}
            </div>
        </button>
    );
}
