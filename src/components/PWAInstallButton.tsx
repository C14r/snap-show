import { useState } from 'react';
import { DownloadSimple, Export, PlusSquare, X } from '@phosphor-icons/react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
    const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
    const [showIOSGuide, setShowIOSGuide] = useState(false);

    if (isInstalled) {
        return null;
    }

    if (isInstallable) {
        return (
            <button
                type="button"
                onClick={install}
                title="SnapShow lokal als App installieren"
                className="h-9 px-3.5 rounded-lg border border-[#3a3a44] bg-[#1e1e24] hover:bg-[#2a2a33] hover:border-[#f97316]/60 text-[#f4f4f5] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
                <DownloadSimple size={16} weight="duotone" className="text-[#f97316]" />
                <span>App installieren</span>
            </button>
        );
    }

    if (isIOS) {
        return (
            <>
                <button
                    type="button"
                    onClick={() => setShowIOSGuide(true)}
                    title="Anleitung zur Installation auf iPhone oder iPad"
                    className="h-9 px-3.5 rounded-lg border border-[#3a3a44] bg-[#1e1e24] hover:bg-[#2a2a33] hover:border-[#f97316]/60 text-[#f4f4f5] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                    <DownloadSimple size={16} weight="duotone" className="text-[#f97316]" />
                    <span>Auf iOS installieren</span>
                </button>

                {showIOSGuide && (
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="ios-install-title"
                        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
                    >
                        <div className="w-full max-w-sm rounded-2xl bg-[#141416] border border-[#2a2a30] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.8)]">
                            <div className="flex items-start justify-between gap-3">
                                <h2
                                    id="ios-install-title"
                                    className="font-display text-lg font-semibold text-white"
                                >
                                    SnapShow auf iPhone / iPad installieren
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowIOSGuide(false)}
                                    aria-label="Hinweis schließen"
                                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#a1a1aa] hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
                                >
                                    <X size={18} weight="duotone" />
                                </button>
                            </div>

                            <ol className="mt-4 space-y-3 text-sm text-[#d4d4dc]">
                                <li className="flex items-start gap-2.5">
                                    <Export
                                        size={18}
                                        weight="duotone"
                                        className="text-[#f97316] shrink-0 mt-0.5"
                                    />
                                    <span>
                                        Tippe in der Safari-Leiste auf das Symbol{' '}
                                        <strong className="text-white font-semibold">Teilen</strong>.
                                    </span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <PlusSquare
                                        size={18}
                                        weight="duotone"
                                        className="text-[#f97316] shrink-0 mt-0.5"
                                    />
                                    <span>
                                        Wähle im Menü{' '}
                                        <strong className="text-white font-semibold">
                                            Zum Home-Bildschirm
                                        </strong>{' '}
                                        aus.
                                    </span>
                                </li>
                            </ol>

                            <button
                                type="button"
                                onClick={() => setShowIOSGuide(false)}
                                className="mt-5 w-full h-10 rounded-lg bg-[#27272d] hover:bg-[#32323a] text-sm font-medium text-white transition-colors cursor-pointer"
                            >
                                Verstanden
                            </button>
                        </div>
                    </div>
                )}
            </>
        );
    }

    return null;
}
