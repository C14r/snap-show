import { ReactNode } from 'react';

interface ToggleRowProps {
    label: ReactNode;
    checked: boolean;
    onChange: (checked: boolean) => void;
    className?: string;
}

export function ToggleRow({ label, checked, onChange, className = '' }: ToggleRowProps) {
    return (
        <label
            className={`flex items-center justify-between gap-3 cursor-pointer text-sm text-[#e4e4e7] ${className}`.trim()}
        >
            <span>{label}</span>
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
            />
        </label>
    );
}

interface RangeFieldProps {
    id: string;
    label: string;
    valueLabel: string;
    min: number;
    max: number;
    step: number;
    value: number;
    onChange: (value: number) => void;
}

export function RangeField({
    id,
    label,
    valueLabel,
    min,
    max,
    step,
    value,
    onChange,
}: RangeFieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
                <label htmlFor={id} className="font-medium text-[#a1a1aa]">
                    {label}
                </label>
                <span className="font-semibold text-[#f4f4f5] tabular-nums">{valueLabel}</span>
            </div>
            <input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(parseFloat(e.target.value))}
                className="w-full accent-[#f97316] cursor-pointer"
            />
        </div>
    );
}

export interface SelectOption<T extends string> {
    value: T;
    label: string;
}

interface SelectFieldProps<T extends string> {
    id: string;
    label: string;
    value: T;
    options: SelectOption<T>[];
    onChange: (value: T) => void;
    action?: ReactNode;
    className?: string;
}

export function SelectField<T extends string>({
    id,
    label,
    value,
    options,
    onChange,
    action,
    className = '',
}: SelectFieldProps<T>) {
    const selectEl = (
        <select
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value as T)}
            className={`${action ? 'flex-1 min-w-0' : 'w-full'} bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer`}
        >
            {options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                    {opt.label}
                </option>
            ))}
        </select>
    );

    return (
        <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
            <label htmlFor={id} className="text-xs font-medium text-[#a1a1aa]">
                {label}
            </label>
            {action ? (
                <div className="flex items-center gap-2">
                    {selectEl}
                    {action}
                </div>
            ) : (
                selectEl
            )}
        </div>
    );
}

interface ProgressBarProps {
    label: string;
    done: number;
    total: number;
}

export function ProgressBar({ label, done, total }: ProgressBarProps) {
    const pct = Math.min(100, Math.round((done / Math.max(1, total)) * 100));
    return (
        <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg px-4 py-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#e4e4e7]">{label}</span>
                <span className="text-[#a1a1aa] tabular-nums">
                    {done} / {total}
                </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#1b1b20] overflow-hidden">
                <div
                    className="h-full bg-[#f97316] transition-[width] duration-150"
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}

interface TextFieldProps {
    id: string;
    label: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
}

export function TextField({ id, label, value, placeholder, onChange }: TextFieldProps) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-xs font-medium text-[#a1a1aa]">
                {label}
            </label>
            <input
                id={id}
                type="text"
                value={value}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                className="w-full bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm transition-colors"
            />
        </div>
    );
}

