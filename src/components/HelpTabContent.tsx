import { ArrowSquareOut, GithubLogo } from '@phosphor-icons/react';

export function HelpTabContent() {
    const shortcuts = [
        { key: 'Leertaste', action: 'Wiedergabe starten oder pausieren (beendet auch Blackout & Einlass-Modus)' },
        { key: '← / →', action: 'Vorheriges oder nächstes Bild bzw. Video' },
        { key: 'N / P', action: 'Immer zum nächsten oder vorherigen Kapitel springen' },
        {
            key: 'Bild↑ / Bild↓',
            action: 'Funk-Presenter (umschaltbar zwischen Einzelfolie und Kapitel)',
        },
        { key: 'B', action: 'Blackout: Leinwand sanft schwarz schalten & pausieren' },
        { key: 'G', action: 'Folien- und Kapitelübersicht öffnen oder schließen' },
        { key: 'S', action: 'Nächsten Musiktitel aus der Playlist abspielen' },
        { key: 'R', action: 'Aktuelles Bild/Video um 90° drehen (Umschalt+R dreht zurück)' },
        { key: 'H', action: 'Aktuelles Bild/Video aus der Show ausblenden (in „Medien“ wiederherstellbar)' },
        { key: 'F', action: 'Vollbildmodus aktivieren oder beenden' },
        { key: 'M', action: 'Gesamten Ton stumm schalten oder aktivieren' },
        { key: 'E', action: 'Einstellungen öffnen oder schließen' },
        { key: 'Esc', action: 'Schließt Übersicht, beendet Blackout oder schließt das Setup' },
    ];

    const formats = [
        {
            label: 'Bilder',
            exts: 'JPG, JPEG, PNG, WebP, GIF, BMP, AVIF',
            note: 'EXIF-Aufnahmedatum wird lokal zum Einblenden und chronologischen Sortieren ausgelesen.',
        },
        {
            label: 'Videos',
            exts: 'MP4, WebM, MOV',
            note: 'Werden automatisch vorgeladen und nahtlos mit Audio-Ducking abgespielt.',
        },
        {
            label: 'Musik',
            exts: 'MP3, M4A, WAV, OGG, FLAC',
            note: 'Aus dem Hauptordner oder aus einem Unterordner „musik“, „music“ bzw. „audio“.',
        },
    ];

    const duckingModes = [
        {
            title: 'Originalton mit Ducking',
            desc: 'Die Hintergrundmusik wird während des Videos sanft auf den eingestellten Prozentpegel abgesenkt und danach wieder eingeblendet.',
        },
        {
            title: 'Originalton (Musik pausieren)',
            desc: 'Die Musik pausiert komplett für die Dauer des Videos und setzt nach dem Video automatisch wieder ein.',
        },
        {
            title: 'Stumm abspielen',
            desc: 'Der Videoton bleibt aus und deine Hintergrundmusik läuft ohne Unterbrechung weiter.',
        },
    ];

    return (
        <div className="flex flex-col gap-5">
            {/* 1. Ordnerstruktur & unterstützte Formate */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div>
                    <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                        Ordnerstruktur &amp; unterstützte Formate
                    </h3>
                    <p className="text-sm text-[#a1a1aa] mt-1">
                        Unterordner der ersten Ebene werden automatisch als Kapitel erkannt und auf Wunsch nach Dateiname (1, 2, 10) oder EXIF-Aufnahmedatum sortiert. Der Ordnername wird automatisch als Haupttitel übernommen.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-4 text-sm font-mono text-[#e4e4e7] leading-7 overflow-x-auto">
                        <div className="text-[#f97316] font-semibold">Sommerurlaub_2026/</div>
                        <div className="pl-4 text-[#d4d4dc]">01_Anreise/ <span className="text-[#7c7c86] font-sans text-xs">→ Kapitel „Anreise“</span></div>
                        <div className="pl-4 text-[#d4d4dc]">02_Strand/ <span className="text-[#7c7c86] font-sans text-xs">→ Kapitel „Strand“</span></div>
                        <div className="pl-4 text-[#d4d4dc]">03_Highlights/ <span className="text-[#7c7c86] font-sans text-xs">→ Kapitel „Highlights“</span></div>
                        <div className="pl-4 text-[#a1a1aa]">musik/ <span className="text-[#7c7c86] font-sans text-xs">→ Hintergrund-Playlist</span></div>
                        <div className="pl-4 text-[#fb923c]">snapshow.json <span className="text-[#7c7c86] font-sans text-xs">→ Optionale Einstellungen (Auto-Save)</span></div>
                    </div>

                    <div className="divide-y divide-[#2a2a30]">
                        {formats.map((item) => (
                            <div key={item.label} className="py-2.5 first:pt-0 last:pb-0">
                                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                    <span className="text-sm font-semibold text-[#f4f4f5]">{item.label}</span>
                                    <span className="text-xs text-[#f97316] tabular-nums">{item.exts}</span>
                                </div>
                                <p className="text-xs text-[#9c9ca6] mt-0.5 leading-relaxed">{item.note}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="text-xs text-[#8e8e98] leading-relaxed">
                    Dateien direkt im Hauptordner landen gesammelt im Kapitel „Allgemein“. Du kannst auch mehrere Themenordner oder eine komplette <span className="font-mono text-[#c4c4cc]">.zip</span>-Show per Drag-and-Drop in den Tab „Medien“ ziehen. In Chrome und Edge lässt sich <span className="font-mono text-[#c4c4cc]">snapshow.json</span> über „Mit Schreibzugriff“ direkt im Ordner aktualisieren (Auto-Save ist standardmäßig aktiv).
                </p>
            </section>

            {/* 2. Design-Presets & Typografie */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-3">
                <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                    Design-Presets &amp; Darstellung
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#c8c8d0]">
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5">
                        <div className="font-semibold text-[#f4f4f5]">Titel &amp; Kapitel</div>
                        <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">
                            Drei Vorlagen (<strong>Kino-Akzent</strong>, <strong>Fotohintergrund</strong>, <strong>Minimalistisch</strong>) mit wählbarer Tailwind-Akzent- und Textfarbe je Stil, 4 Schriftarten (Modern, Editorial Serif, Schmal, Schreibmaschine) sowie optionaler kleiner Kategorie-Einblendung auf allen Bildern und Videos (Position passend zum Stil).
                        </p>
                    </div>
                    <div className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5">
                        <div className="font-semibold text-[#f4f4f5]">Bilder &amp; Videos</div>
                        <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">
                            Frei kombinierbar mit drei Medien-Looks: <strong>Kino-Blur</strong> (weicher Ambient-Hintergrund &amp; Zoom), <strong>Schwarz pur</strong> (tiefschwarz &amp; ruhig) und <strong>Galerie-Rahmen</strong> (helles Passepartout, kompatibel mit 90°-Drehung und Safe Area).
                        </p>
                    </div>
                </div>
            </section>

            {/* 3. Tastenkürzel & Funk-Presenter */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <div>
                    <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                        Tastenkürzel &amp; Funk-Presenter
                    </h3>
                    <p className="text-sm text-[#a1a1aa] mt-1">
                        Ein Doppelklick auf die Bühne schaltet jederzeit ins Vollbild. Klicks auf den linken oder rechten Rand blättern zurück oder vor (abschaltbar unter „Steuerung“).
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-[#2a2a30] md:divide-y-0">
                    {shortcuts.map((sc) => (
                        <div
                            key={sc.key}
                            className="py-2.5 border-b border-[#2a2a30] flex items-center gap-3"
                        >
                            <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded-md px-2 py-1 text-xs font-medium text-[#f4f4f5] whitespace-nowrap shrink-0 min-w-[92px] text-center">
                                {sc.key}
                            </kbd>
                            <span className="text-sm text-[#c8c8d0] leading-snug">{sc.action}</span>
                        </div>
                    ))}
                </div>
            </section>

            {/* 4. Beamer-Tipps, Audio-Ducking & Ablauf */}
            <section className="bg-[#1b1b20] border border-[#2a2a30] rounded-xl p-5 flex flex-col gap-4">
                <h3 className="text-[0.98rem] font-semibold text-[#f4f4f5]">
                    Beamer-Tipps, Audio-Ducking &amp; Ablauf
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    {duckingModes.map((mode) => (
                        <div
                            key={mode.title}
                            className="bg-[#0f0f12] border border-[#2a2a30] rounded-lg p-3.5"
                        >
                            <div className="text-sm font-semibold text-[#f4f4f5]">{mode.title}</div>
                            <p className="text-xs text-[#9c9ca6] mt-1 leading-relaxed">{mode.desc}</p>
                        </div>
                    ))}
                </div>

                <div className="divide-y divide-[#2a2a30] text-sm text-[#c8c8d0]">
                    <div className="py-2.5">
                        <span className="font-semibold text-[#f4f4f5]">Änderungen übernehmen vs. Neu starten: </span>
                        Wenn du während der Vorführung Einstellungen änderst, behält „Änderungen übernehmen“ deine aktuelle Folie und Musikposition bei. „Neu starten“ beginnt bewusst wieder bei Folie 1.
                    </div>
                    <div className="py-2.5">
                        <span className="font-semibold text-[#f4f4f5]">Praxistipp für den Abend: </span>
                        Starte mit <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded px-1.5 py-0.5 text-xs text-[#f4f4f5]">F</kbd> ins Vollbild und lasse „Bildschirm wach halten“ aktiv, damit sich dein Laptop nicht sperrt. Bei spontanen Wortmeldungen einfach <kbd className="bg-[#0f0f12] border border-[#3c3c46] rounded px-1.5 py-0.5 text-xs text-[#f4f4f5]">B</kbd> für Blackout drücken.
                    </div>
                    <div className="py-2.5 pb-0">
                        <span className="font-semibold text-[#f4f4f5]">Datenschutz, snapshow.json &amp; ZIP: </span>
                        Sämtliche Fotos, Videos, EXIF-Daten, Musikdateien und ZIP-Pakete werden ausschließlich lokal auf deinem Gerät verarbeitet und nirgendwo hochgeladen. Mit <span className="font-mono text-xs text-[#e4e4e7]">snapshow.json</span> speicherst du Einstellungen, Design-Farben, Schriftart, Sortierung, manuelle Reihenfolgen, Favoriten, Kapitel-Titel, Drehungen und ausgeblendete Medien direkt im Ordner – oder exportierst im Tab „Medien“ den gesamten Ordner verlustfrei als <span className="font-mono text-xs text-[#e4e4e7]">.zip</span>-Paket zum einfachen Weitergeben.
                    </div>
                </div>
            </section>

            {/* Copyright & GitHub */}
            <div className="flex items-center justify-between gap-3 flex-wrap px-1 pt-1 text-xs text-[#8e8e98]">
                <span>© 2026 C14r · SnapShow</span>
                <a
                    href="https://github.com/C14r/snap-show"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#a1a1aa] hover:text-[#f97316] transition-colors"
                >
                    <GithubLogo size={15} weight="duotone" className="shrink-0" />
                    <span>github.com/C14r/snap-show</span>
                    <ArrowSquareOut size={13} weight="duotone" className="shrink-0 opacity-75" />
                </a>
            </div>
        </div>
    );
}
