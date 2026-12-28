# SnapShow

Lokaler Foto- und Video-Player für Beamer, TV und Laptop – **100 % lokal auf deinem Gerät**, offline-fähig als PWA, ohne Upload und ohne Server.

SnapShow verwandelt lokale Ordnerstrukturen sofort in eine ruhige, kapitelbasierte Präsentation mit kombinierbaren Design-Presets, anpassbarer Schriftart & Farben, sanften Übergängen, Hintergrundmusik, Audio-Ducking bei Videos, Beamer-Feintuning und direkter Ordner-Konfiguration (`snapshow.json`).

## Funktionen

- **Automatische Kapitelerkennung & Haupttitel**: Unterordner werden per Dateiauswahl, Direktzugriff (Chrome/Edge) oder Drag-and-Drop eingelesen und natürlich auf Deutsch sortiert (`1, 2, 10`). Der Name des Hauptordners wird automatisch als Haupttitel übernommen (sofern `snapshow.json` keinen eigenen Titel enthält).
- **Letzten Ordner wieder öffnen**: In Chrome/Edge wird das zuletzt geöffnete Ordner-Handle lokal in IndexedDB gemerkt – beim nächsten Start genügt ein Klick.
- **Kombinierbare Design-Presets**:
    - **Titel & Kapitel**: *Kino-Akzent*, *Fotohintergrund* und *Minimalistisch* mit **Tailwind-CSS-Farbfeldern** für Akzent- und Textfarbe (pro Stil gespeichert, inkl. Reset).
    - **Bilder & Videos**: *Kino-Blur* (Ambient-Hintergrund + Zoom), *Schwarz pur* (ruhig & ablenkungsfrei) und *Galerie-Rahmen* (helles Passepartout, kompatibel mit 90°-Drehung & Safe Area).
    - **Globale Schriftart**: *Modern* (`Outfit`), *Editorial Serif* (`Playfair Display`), *Schmal* (`Oswald`) und *Schreibmaschine* (`IBM Plex Mono`) – auch im Offline-PWA-Cache enthalten.
    - **Kategorie auf allen Medienfolien**: Optionale kleine Kapitel-Einblendung auf Bildern und Videos, automatisch im Stil und an der passenden Position des aktiven Titel-Presets (*oben links*, *unten links* oder *unten rechts*).
- **Flexible Themenliste & Medienpflege**:
    - Kapitel aktivieren/deaktivieren, inline umbenennen, führende Nummern (`01_`, `02-`) entfernen sowie per Drag-and-Drop oder Pfeilen umsortieren.
    - Sortierung innerhalb der Kapitel wahlweise nach **Dateiname (`1, 2, 10`)** oder chronologisch nach **EXIF-Aufnahmedatum** (mit Dateidatum als Fallback für Videos/PNGs).
    - Einzelne Fotos/Videos während der Probe per **`H`** ausblenden (und im Tab *Medien* wiederherstellen) – ohne Dateien auf der Festplatte zu löschen.
    - Falsch ausgerichtete Fotos/Videos per **`R`** (oder `Umschalt+R`), Steuerleiste bzw. Übersicht verlustfrei um 90° drehen.
- **Intro-, Kapitel- & Outro-Folien**: Medienzähler, optionaler Endlos-Modus sowie **Einlass-Modus** (Startbild pausiert mit Hintergrundmusik).
- **Übergänge, Zufall & Darstellung**: Crossfade, Zoom-Fade, Slide oder harter Schnitt, Ken-Burns-Zoom, Folien-Shuffle (pro Kapitel oder komplett), Blur-Hintergrund für Hochkantmedien, Dateinamen-/Untertitel-Einblendung sowie optionales **EXIF-Aufnahmedatum** (JPEG, lokal aus den ersten 64 KB).
- **Beamer-Feintuning**: Safe-Area-Randabstand (`0–8 %`) gegen TV-/Beamer-Overscan sowie Regler für Helligkeit und Kontrast.
- **Musik & Video-Ducking**: Playlist mit Shuffle, Loop, sanftem Fade und Titelsprung (`S`). Bei Videos kann die Musik automatisch abgesenkt (Ducking), pausiert oder ungestört weitergespielt werden.
- **Live-Bedienung für Beamer & TV**:
    - Gesamtfortschrittsbalken & Restzeit-Anzeige (`X / Y · noch ca. …`) in der Steuerleiste
    - Positionserhalt beim Übernehmen von Einstellungen mitten in der Show
    - Bildschirm wach halten (Screen Wake Lock API)
    - Blackout-Modus (`B`) für Zwischenansagen
    - Folien- und Kapitelübersicht (`G`) mit direkter 90°-Drehfunktion
    - Umschaltbares Funk-Presenter-Verhalten für `Bild↑` / `Bild↓`
    - Klick-Navigation links/rechts auf der Bühne & Doppelklick-Vollbild
- **`snapshow.json` & portables ZIP-Paket**:
    - Eine `snapshow.json` im Hauptordner wird automatisch erkannt und geladen (inkl. Einstellungen, Design-Farben, Schriftart, Sortierung, manueller Kapitel-Reihenfolgen, Favoriten, Kapitel-Titeln, Drehungen und ausgeblendeten Medien).
    - **Verlustfreier ZIP-Export & -Import** direkt im Tab *Medien*: Den gesamten Ordner (alle Fotos & Videos inklusive ausgeblendeter Dateien, Musik sowie `snapshow.json`) schnell und ohne Qualitätsverlust als `.zip` exportieren und per Drag-and-Drop oder Button wieder öffnen – 100 % lokal im Browser.
    - In Chrome/Edge direktes Zurückspeichern und standardmäßig aktives **Auto-Save** für `snapshow.json` über die File System Access API (in anderen Browsern als Ein-Klick-Download).
- **PWA / Offline-Unterstützung**: Installierbar auf Desktop, Android und iOS (inkl. In-App-Install-Button und Offline-Hinweis). Medien werden direkt von der Festplatte gestreamt – nicht komplett in den RAM geladen.

## Ordnerstruktur für Medien

```text
Sommerurlaub_2026/
├── 01_Anreise/          → Kapitel „Anreise“
├── 02_Strand/           → Kapitel „Strand“
├── 03_Highlights/       → Kapitel „Highlights“
├── musik/               → Hintergrund-Playlist (alternativ „music“ oder „audio“)
└── snapshow.json        → Optionale Ordner-Konfiguration (automatisch geladen)
```

Dateien direkt im Hauptordner landen im Kapitel **Allgemein**. Es können auch mehrere Themenordner gleichzeitig per Drag-and-Drop in das Fenster gezogen werden.

### Unterstützte Formate

| Typ    | Dateiendungen                                      |
| ------ | -------------------------------------------------- |
| Bilder | `JPG`, `JPEG`, `PNG`, `WebP`, `GIF`, `BMP`, `AVIF` |
| Videos | `MP4`, `WebM`, `MOV`                               |
| Audio  | `MP3`, `M4A`, `WAV`, `OGG`, `FLAC`                 |

## Tastenkürzel & Steuerung

| Taste              | Funktion                                                               |
| ------------------ | ---------------------------------------------------------------------- |
| `Leertaste`        | Wiedergabe starten / pausieren (beendet auch Blackout & Einlass-Modus) |
| `←` / `→`          | Vorheriges / nächstes Bild bzw. Video                                  |
| `N` / `P`          | Nächstes / vorheriges Kapitel                                          |
| `Bild↑` / `Bild↓`  | Funk-Presenter (Medium oder Kapitel, einstellbar)                      |
| `R` / `Umschalt+R` | Aktuelles Medium um 90° vorwärts / rückwärts drehen                    |
| `H`                | Aktuelles Medium ausblenden (im Tab *Medien* wiederherstellbar)        |
| `B`                | Blackout an/aus                                                        |
| `G`                | Folien- und Kapitelübersicht öffnen/schließen                          |
| `S`                | Nächsten Musiktitel abspielen                                          |
| `F`                | Vollbildmodus an/aus                                                   |
| `M`                | Ton stumm schalten / aktivieren                                        |
| `E`                | Einstellungen öffnen/schließen                                         |
| `Esc`              | Schließt Übersicht, beendet Blackout oder schließt Setup               |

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

Alle Fotos, Videos, EXIF-Daten und Audiodateien werden ausschließlich lokal auf deinem Gerät verarbeitet. Es findet **kein Upload** auf einen Server statt. Im `localStorage` bzw. in `snapshow.json` landen lediglich Einstellungen, Kapitel-Anpassungen, Drehungen und ausgeblendete Medien-Verweise – niemals Mediendateien. In Chrome/Edge wird zusätzlich das zuletzt geöffnete Verzeichnis-Handle lokal in IndexedDB abgelegt.

## Tech-Stack

- React 19 & TypeScript
- Vite 8 & `vite-plugin-pwa`
- Tailwind CSS v4
- Phosphor Icons (Duotone)
- `fflate` (lokales ZIP-Paket im Store-Modus)

## Weitere Dokumente

- [CHANGELOG.md](./CHANGELOG.md) – Versionshistorie
- [ROADMAP.md](./ROADMAP.md) – Geplante Weiterentwicklungen

## Lizenz

Veröffentlicht unter der [Apache-2.0-Lizenz](./LICENSE).
