# SnapShow

Lokaler Foto- und Video-Player für Beamer, TV und Laptop – komplett im Browser, ohne Upload und ohne Server.

SnapShow verwandelt lokale Ordnerstrukturen sofort in eine ruhige, kapitelbasierte Präsentation mit sanften Übergängen, Titel- und Abschlussfolien, abgestimmter Hintergrundmusik, Audio-Ducking bei Videos und speicherbaren Presets.

## Funktionen

- **Automatische Kapitelerkennung**: Unterordner werden per Dateiauswahl oder Drag-and-Drop eingelesen und natürlich auf Deutsch sortiert (`1, 2, 10`).
- **Flexible Themenliste**: Kapitel aktivieren/deaktivieren, inline umbenennen, führende Nummern (`01_`, `02-`) entfernen sowie per Drag-and-Drop oder Pfeilen umsortieren.
- **Intro-, Kapitel- & Outro-Folien**: Drei Stilvarianten (Akzentlinie, abgedunkeltes Hintergrundbild, minimalistisch), Medienzähler und optionaler Endlos-Modus.
- **Übergänge & Darstellung**: Crossfade, Zoom-Fade, Slide oder harter Schnitt, Ken-Burns-Zoom, Blur-Hintergrund für Hochkantfotos und optionale Dateinamen-/Untertitel-Einblendung.
- **Musik & Video-Ducking**: Playlist mit Shuffle, Loop, sanftem Fade und Titelsprung (`S`). Bei Videos kann die Musik automatisch abgesenkt (Ducking), pausiert oder ungestört weitergespielt werden.
- **Live-Bedienung für Beamer & TV**:
    - Positionserhalt beim Übernehmen von Einstellungen mitten in der Show
    - Bildschirm wach halten (Screen Wake Lock API)
    - Blackout-Funktion (`B`) für Zwischenansagen
    - Folien- und Kapitelübersicht (`G`) zum schnellen Zurückspringen
    - Umschaltbares Funk-Presenter-Verhalten für `Bild↑` / `Bild↓`
    - Klick-Navigation links/rechts auf der Bühne & Doppelklick-Vollbild
- **Presets & Konfiguration**: Benannte Presets lokal im Browser speichern oder als `.json`-Datei exportieren und importieren.
- **Integrierte Anleitung**: Aufgeräumter 5-Tab-Einstellungsdialog inklusive eigenem Anleitungs-Tab direkt in der App.

## Ordnerstruktur für Medien

```text
Sommerurlaub_2026/
├── 01_Anreise/          → Kapitel „Anreise“
├── 02_Strand/           → Kapitel „Strand“
├── 03_Highlights/       → Kapitel „Highlights“
└── musik/               → Hintergrund-Playlist (alternativ „music“ oder „audio“)
```

Dateien direkt im Hauptordner landen im Kapitel **Allgemein**. Es können auch mehrere Themenordner gleichzeitig per Drag-and-Drop in das Fenster gezogen werden.

### Unterstützte Formate

| Typ    | Dateiendungen                             |
| ------ | ----------------------------------------- |
| Bilder | `JPG`, `JPEG`, `PNG`, `WebP`, `GIF`, `BMP`, `AVIF` |
| Videos | `MP4`, `WebM`, `MOV`                      |
| Audio  | `MP3`, `M4A`, `WAV`, `OGG`, `FLAC`        |

## Tastenkürzel & Steuerung

| Taste           | Funktion                                                   |
| --------------- | ---------------------------------------------------------- |
| `Leertaste`     | Wiedergabe starten / pausieren (beendet auch Blackout)     |
| `←` / `→`       | Vorheriges / nächstes Bild bzw. Video                      |
| `N` / `P`       | Nächstes / vorheriges Kapitel                              |
| `Bild↑` / `Bild↓` | Funk-Presenter (Medium oder Kapitel, einstellbar)        |
| `B`             | Blackout an/aus                                            |
| `G`             | Folien- und Kapitelübersicht öffnen/schließen              |
| `S`             | Nächsten Musiktitel abspielen                              |
| `F`             | Vollbildmodus an/aus                                       |
| `M`             | Ton stumm schalten / aktivieren                            |
| `E`             | Einstellungen öffnen/schließen                             |
| `Esc`           | Schließt Übersicht, beendet Blackout oder schließt Setup   |

Zusätzlich schaltet ein **Doppelklick auf die Bühne** das Vollbild um.

## Lokale Entwicklung

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install
npm run dev
```

Produktions-Build und TypeScript-Prüfung:

```bash
npm run lint
npm run build
npm run preview
```

## Datenschutz

Alle Fotos, Videos und Audiodateien werden ausschließlich lokal im Arbeitsspeicher des Browsers verarbeitet. Es findet **kein Upload** auf einen Server statt. Im `localStorage` landen lediglich Einstellungen und benannte Presets (keine Mediendateien).

## Tech-Stack

- React 19 & TypeScript
- Vite 8
- Tailwind CSS v4
- Phosphor Icons (Duotone)

## Weitere Dokumente

- [CHANGELOG.md](./CHANGELOG.md) – Versionshistorie
- [ROADMAP.md](./ROADMAP.md) – Geplante Weiterentwicklungen

## Lizenz

Veröffentlicht unter der [Apache-2.0-Lizenz](./LICENSE).
