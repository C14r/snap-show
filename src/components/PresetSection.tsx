import { useRef, useState } from 'react';
import {
    DownloadSimple,
    FileCode,
    FloppyDisk,
    FolderOpen,
    Trash,
    UploadSimple,
} from '@phosphor-icons/react';
import { PresentationPreset } from '../types/player';

interface PresetSectionProps {
    presets: PresentationPreset[];
    hasThemes: boolean;
    hasWritableFolder: boolean;
    onSavePreset: (name: string, includeThemes: boolean) => void;
    onLoadPreset: (preset: PresentationPreset) => void;
    onDeletePreset: (id: string) => void;
    onExportPreset: (name: string, includeThemes: boolean) => void;
    onExportFolderConfig: (includeThemes: boolean) => void;
    onImportPresetFile: (file: File) => void;
}

export function PresetSection({
    presets,
    hasThemes,
    hasWritableFolder,
    onSavePreset,
    onLoadPreset,
    onDeletePreset,
    onExportPreset,
    onExportFolderConfig,
    onImportPresetFile,
}: PresetSectionProps) {
    const [presetName, setPresetName] = useState('');
    const [includeThemes, setIncludeThemes] = useState(true);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleSave = () => {
        const trimmed = presetName.trim();
        if (!trimmed) return;
        onSavePreset(trimmed, includeThemes && hasThemes);
        setPresetName('');
    };

    const handleExportCurrent = () => {
        const name = presetName.trim() || 'Beamer-Konfiguration';
        onExportPreset(name, includeThemes && hasThemes);
    };

    const formatDate = (iso: string) => {
        try {
            return new Intl.DateTimeFormat('de-DE', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            }).format(new Date(iso));
        } catch {
            return '';
        }
    };

    return (
        <section className="md:col-span-2 bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="text-[0.95rem] font-semibold text-[#f4f4f5]">Presets speichern &amp; laden</h3>
                <span className="text-xs text-[#a1a1aa] tabular-nums">
                    {presets.length} {presets.length === 1 ? 'Preset' : 'Presets'} gespeichert
                </span>
            </div>

            {/* Save / Export / Import row */}
            <div className="flex items-center gap-2.5 flex-wrap">
                <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSave();
                        }
                    }}
                    placeholder="Name z. B. Sommerurlaub ruhig"
                    aria-label="Preset-Name"
                    className="flex-1 min-w-[200px] bg-[#0f0f12] border border-[#2a2a30] focus:border-[#f97316] text-[#f4f4f5] placeholder:text-[#6f6f78] rounded-lg px-3 py-2 text-sm transition-colors"
                />

                <button
                    type="button"
                    onClick={handleSave}
                    disabled={!presetName.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <FloppyDisk size={16} weight="duotone" />
                    Speichern
                </button>

                <button
                    type="button"
                    onClick={handleExportCurrent}
                    title="Aktuelle Einstellungen als JSON-Datei herunterladen"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <DownloadSimple size={16} weight="duotone" />
                    Export (.json)
                </button>

                <button
                    type="button"
                    onClick={() => onExportFolderConfig(includeThemes && hasThemes)}
                    title={
                        hasWritableFolder
                            ? 'snapshow.json direkt in den geöffneten Ordner schreiben'
                            : 'Als snapshow.json herunterladen, um sie in deinen Präsentationsordner zu legen'
                    }
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <FileCode size={16} weight="duotone" className="text-[#f97316]" />
                    {hasWritableFolder ? 'In Ordner speichern' : 'snapshow.json'}
                </button>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            onImportPresetFile(file);
                        }
                        e.target.value = '';
                    }}
                />
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="JSON-Preset von diesem Gerät importieren"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[#0f0f12] hover:bg-[#23232a] border border-[#2a2a30] text-[#e4e4e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <UploadSimple size={16} weight="duotone" />
                    Import (.json)
                </button>
            </div>

            {hasThemes && (
                <label className="flex items-center justify-between gap-3 cursor-pointer text-sm text-[#c4c4cc]">
                    <span>Themen-Reihenfolge, eigene Titel und Auswahl mit im Preset sichern</span>
                    <input
                        type="checkbox"
                        checked={includeThemes}
                        onChange={(e) => setIncludeThemes(e.target.checked)}
                        className="w-[18px] h-[18px] accent-[#f97316] cursor-pointer shrink-0"
                    />
                </label>
            )}

            {/* Saved presets list separated by hairline dividers */}
            {presets.length > 0 ? (
                <div className="divide-y divide-[#2a2a30] border-t border-[#2a2a30] pt-1 max-h-44 overflow-y-auto setup-scroll">
                    {presets.map((preset) => {
                        const themeCount = preset.themeOverrides?.length ?? 0;
                        const dateLabel = formatDate(preset.savedAt);
                        return (
                            <div
                                key={preset.id}
                                className="flex items-center justify-between gap-3 py-2.5 px-1 hover:bg-white/[0.02] transition-colors"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium text-[#f4f4f5] truncate">
                                        {preset.name}
                                    </div>
                                    <div className="text-xs text-[#8e8e98] tabular-nums flex items-center gap-1.5 flex-wrap mt-0.5">
                                        <span>{String(preset.settings.slideDuration).replace('.', ',')} s Bilddauer</span>
                                        <span aria-hidden="true">·</span>
                                        <span>{preset.settings.transStyle}</span>
                                        {themeCount > 0 && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>{themeCount} Themen</span>
                                            </>
                                        )}
                                        {dateLabel && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>{dateLabel}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => onLoadPreset(preset)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#27272e] hover:bg-[#f97316] hover:text-[#09090b] text-[#f4f4f5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <FolderOpen size={14} weight="duotone" />
                                        Laden
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onDeletePreset(preset.id)}
                                        aria-label={`Preset ${preset.name} löschen`}
                                        title="Preset löschen"
                                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#8e8e98] hover:text-[#ef4444] hover:bg-[#ef4444]/10 transition-colors cursor-pointer"
                                    >
                                        <Trash size={15} weight="duotone" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="text-xs text-[#7c7c86]">
                    Noch keine Presets gespeichert. Alle Einstellungen werden zusätzlich automatisch lokal gemerkt.
                </p>
            )}
        </section>
    );
}
