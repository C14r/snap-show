import { useEffect, useRef, useState } from 'react';
import {
    BookOpenIcon,
    DownloadSimpleIcon,
    PencilSimpleIcon,
    UploadSimpleIcon,
} from '@phosphor-icons/react';
import { Messages } from '@/i18n';
import { NotesImportMode } from '@/utils/notesMarkdown';
import { MarkdownNoteView } from '@/components/presenter/MarkdownNoteView';

interface PresenterNotesEditorProps {
    slideKey: string;
    savedNote: string;
    hasAnyNotes: boolean;
    labels: Messages['presenter'];
    cancelLabel: string;
    onSaveNote: (slideKey: string, text: string) => void;
    onImportMarkdown: (markdown: string, mode: NotesImportMode) => void;
    onExportNotes: () => void;
}

export function PresenterNotesEditor({
    slideKey,
    savedNote,
    hasAnyNotes,
    labels,
    cancelLabel,
    onSaveNote,
    onImportMarkdown,
    onExportNotes,
}: PresenterNotesEditorProps) {
    const [draft, setDraft] = useState<string>(savedNote);
    const [mode, setMode] = useState<'read' | 'edit'>('read');
    const [status, setStatus] = useState<'idle' | 'saved'>('idle');
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const debounceRef = useRef<number | null>(null);
    const savedTimerRef = useRef<number | null>(null);
    const activeKeyRef = useRef<string>(slideKey);
    const lastSentRef = useRef<string>(savedNote);
    const onSaveRef = useRef(onSaveNote);

    onSaveRef.current = onSaveNote;

    const flush = (targetKey: string, text: string) => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        if (text === lastSentRef.current) return;
        lastSentRef.current = text;
        onSaveRef.current(targetKey, text);
        setStatus('saved');
        if (savedTimerRef.current !== null) {
            window.clearTimeout(savedTimerRef.current);
        }
        savedTimerRef.current = window.setTimeout(() => setStatus('idle'), 1600);
    };

    // Flush pending edit when switching slides, then load the new slide's note
    useEffect(() => {
        if (activeKeyRef.current !== slideKey) {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
                debounceRef.current = null;
                onSaveRef.current(activeKeyRef.current, draft);
            }
            activeKeyRef.current = slideKey;
            lastSentRef.current = savedNote;
            setDraft(savedNote);
            setStatus('idle');
            return;
        }
        // Sync external updates (e.g., notes.md import or folder reload) when no local edit is pending
        if (debounceRef.current === null && savedNote !== lastSentRef.current) {
            lastSentRef.current = savedNote;
            setDraft(savedNote);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slideKey, savedNote]);

    useEffect(() => {
        return () => {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
            if (savedTimerRef.current !== null) {
                window.clearTimeout(savedTimerRef.current);
            }
        };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const nextVal = e.target.value;
        setDraft(nextVal);
        setStatus('idle');
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
        }
        const keyAtEdit = activeKeyRef.current;
        debounceRef.current = window.setTimeout(() => {
            flush(keyAtEdit, nextVal);
        }, 280);
    };

    const runImport = async (file: File, importMode: NotesImportMode) => {
        try {
            const text = await file.text();
            onImportMarkdown(text, importMode);
            setMode('read');
        } catch {
            // Ignored silently; main tab reports read errors if applicable
        }
    };

    return (
        <div className="flex flex-col gap-2 pt-3 border-t border-[#2a2a30] min-h-0 flex-1">
            <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,text/markdown,text/plain"
                className="hidden"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                        if (hasAnyNotes) {
                            setPendingFile(file);
                        } else {
                            void runImport(file, 'merge');
                        }
                    }
                    e.target.value = '';
                }}
            />

            <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                <div className="flex items-center gap-2">
                    <label
                        htmlFor="presenter-slide-notes"
                        className="font-medium text-[#d4d4dc] whitespace-nowrap"
                    >
                        {labels.notesLabel}
                    </label>
                    <div
                        role="group"
                        aria-label={labels.notesModeAria}
                        className="inline-flex items-center rounded-md bg-[#141416] border border-[#2a2a30] p-0.5"
                    >
                        <button
                            type="button"
                            aria-pressed={mode === 'read'}
                            onClick={() => {
                                flush(activeKeyRef.current, draft);
                                setMode('read');
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                mode === 'read'
                                    ? 'bg-[#f97316] text-[#09090b] font-semibold'
                                    : 'text-[#8e8e98] hover:text-[#f4f4f5]'
                            }`}
                        >
                            <BookOpenIcon size={12} weight="duotone" />
                            <span>{labels.notesReadMode}</span>
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === 'edit'}
                            onClick={() => setMode('edit')}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                mode === 'edit'
                                    ? 'bg-[#f97316] text-[#09090b] font-semibold'
                                    : 'text-[#8e8e98] hover:text-[#f4f4f5]'
                            }`}
                        >
                            <PencilSimpleIcon size={12} weight="duotone" />
                            <span>{labels.notesEditMode}</span>
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {status === 'saved' && (
                        <span className="text-[11px] text-[#fb923c] font-medium whitespace-nowrap mr-0.5">
                            {labels.notesSaved}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title={labels.notesImportTitle}
                        aria-label={labels.notesImportTitle}
                        className="w-7 h-7 rounded-md inline-flex items-center justify-center bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#d4d4dc] transition-colors cursor-pointer"
                    >
                        <UploadSimpleIcon size={13} weight="duotone" />
                    </button>
                    <button
                        type="button"
                        disabled={!hasAnyNotes}
                        onClick={onExportNotes}
                        title={labels.notesExportTitle}
                        aria-label={labels.notesExportTitle}
                        className="w-7 h-7 rounded-md inline-flex items-center justify-center bg-[#1b1b20] hover:bg-[#27272e] border border-[#2a2a30] text-[#d4d4dc] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                    >
                        <DownloadSimpleIcon size={13} weight="duotone" />
                    </button>
                </div>
            </div>

            {pendingFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-[#141416] border border-[#f97316]/45 text-[11px]">
                    <span className="text-[#e4e4e7] truncate max-w-full">
                        {pendingFile.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                const file = pendingFile;
                                setPendingFile(null);
                                void runImport(file, 'merge');
                            }}
                            className="px-2 py-1 rounded bg-[#f97316] hover:bg-[#fb923c] text-[#09090b] font-semibold cursor-pointer whitespace-nowrap"
                        >
                            {labels.notesImportMerge}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const file = pendingFile;
                                setPendingFile(null);
                                void runImport(file, 'replace');
                            }}
                            className="px-2 py-1 rounded bg-[#27272e] hover:bg-[#32323c] border border-[#3c3c46] text-[#f4f4f5] font-medium cursor-pointer whitespace-nowrap"
                        >
                            {labels.notesImportReplace}
                        </button>
                        <button
                            type="button"
                            onClick={() => setPendingFile(null)}
                            className="px-1.5 py-1 text-[#8e8e98] hover:text-white cursor-pointer whitespace-nowrap"
                        >
                            {cancelLabel}
                        </button>
                    </div>
                </div>
            )}

            {mode === 'read' ? (
                <div
                    onClick={() => {
                        if (!draft.trim()) setMode('edit');
                    }}
                    className={`w-full flex-1 min-h-[104px] max-h-[260px] lg:max-h-none overflow-y-auto setup-scroll rounded-lg bg-[#141416] border border-[#2a2a30] px-3.5 py-2.5 ${
                        !draft.trim() ? 'cursor-text' : ''
                    }`}
                >
                    <MarkdownNoteView text={draft} emptyText={labels.notesEmptyHint} />
                </div>
            ) : (
                <textarea
                    id="presenter-slide-notes"
                    value={draft}
                    onChange={handleChange}
                    onBlur={() => flush(activeKeyRef.current, draft)}
                    placeholder={labels.notesPlaceholder}
                    rows={4}
                    className="w-full flex-1 min-h-[104px] max-h-[260px] lg:max-h-none resize-y rounded-lg bg-[#141416] border border-[#2a2a30] px-3 py-2.5 text-sm font-mono text-[#f4f4f5] placeholder:text-[#63636e] leading-relaxed focus:outline-none focus:border-[#f97316] transition-colors"
                />
            )}
        </div>
    );
}
