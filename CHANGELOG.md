# Changelog

Alle wesentlichen Änderungen an **SnapShow** werden in dieser Datei festgehalten.
Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/).

## [1.0.0] - 2026-12-27 (Vorabstand / noch nicht veröffentlicht)

### Hinzugefügt
- **Ordner-Import & Drag-and-Drop**: Rekursives Einlesen ganzer Hauptordner oder mehrerer paralleler Themenordner mit natürlicher deutscher Sortierung (`Intl.Collator`). Der Name des geöffneten Hauptordners wird automatisch als Haupttitel übernommen (sofern `snapshow.json` keinen eigenen vorgibt).
- **Themenverwaltung**: Kapitel aktivieren/deaktivieren, Präfixe (`01_`, `02-`) entfernen, inline umbenennen sowie per Drag-and-Drop und Pfeiltasten umsortieren.
- **Kombinierbare Design-Presets**:
    - **Titel & Kapitel**: *Kino-Akzent*, *Fotohintergrund* und *Minimalistisch* mit Live-Mini-Vorschau sowie **Tailwind-CSS-Farbfeldern** für Akzent- und Textfarbe (pro Stil gespeichert, inkl. Reset).
    - **Bilder & Videos**: *Kino-Blur* (weicher Ambient-Hintergrund + Zoom), *Schwarz pur* (tiefschwarz & ruhig) und *Galerie-Rahmen* (helles Passepartout, kompatibel mit 90°-Drehung und Safe Area).
- **Globale Schriftarten-Auswahl**: Vier Schriftstile für alle Titel und Kategorie-Hinweise – **Modern** (`Outfit`), **Editorial Serif** (`Playfair Display`), **Schmal** (`Oswald`) und **Schreibmaschine** (`IBM Plex Mono`) – mit Live-Vorschau und erweitertem Offline-Font-Cache.
- **Kategorie auf allen Bildern & Videos**: Optionale kleine Kapitel-Einblendung auf Medienfolien, automatisch passend zu Stil, Schriftart und Farben des aktiven Titel-Presets positioniert (*oben links*, *unten links* oder *unten rechts*). Doppelte Kapitelnamen mit *„Kapitel & Dateiname“* werden vermieden.
- **Bühne & Darstellung**: Doppelgepufferte A/B-Bühne mit Crossfade, Zoom-Fade, Slide und hartem Schnitt, Ken-Burns-Zoom, Blur-Hintergrund für Hochkantmedien sowie optionaler Dateinamen-/Untertitel-Einblendung.
- **Intro-, Kapitel- & Outro-Folien**: Medienzähler, optionaler Endlos-Modus sowie **Einlass-Modus** (pausiertes Startbild mit Hintergrundmusik bis zum Start per `Leertaste`).
- **Musik & Video-Audio-Ducking**: Playlist mit Shuffle, Loop, Fade und Titelsprung (`S`), automatisches Vorladen kommender Bilder und Videos sowie drei Tonmodi für Videos (Ducking, Pause, Stumm).
- **Positionserhalt**: „Änderungen übernehmen“ behält während einer laufenden Präsentation die aktuelle Folie und Musikposition bei; „Neu starten“ beginnt bewusst bei Folie 1.
- **Beamer-Komfort & Feintuning**: Screen Wake Lock gegen Standby, Blackout-Modus (`B`), Folien- und Kapitelübersicht (`G`), Safe-Area-Rand (`0–8 %`) gegen Overscan, Helligkeits- und Kontrastregler, Gesamtfortschrittsbalken mit Restzeit-Anzeige, umschaltbarer Funk-Presenter-Modus (`Bild↑`/`Bild↓`), Bühnen-Klicknavigation und Doppelklick-Vollbild.
- **Medienpflege live in der Show**:
    - **90°-Drehen** (`R` / `Umschalt+R`, Button in der Steuerleiste sowie in der Übersicht) mit passgenauer Seitenverhältnis-Skalierung und ohne Konflikt mit Ken Burns.
    - **Ausblenden** (`H` oder Button in der Steuerleiste) mit Wiederherstellen-Liste im Tab *Medien*.
- **Folien-Zufallswiedergabe**: Deterministisches Mischen pro Kapitel oder über alle Medien hinweg (inkl. *Neu mischen*).
- **EXIF-Aufnahmedatum & Sortierung**: Zero-Dependency-Auslesen von JPEG-Aufnahmedaten und Zeitstempeln aus den ersten 64 KB mit dezenter Einblendung unten links sowie optionaler **chronologischer Sortierung innerhalb der Kapitel** (mit Dateidatum als Fallback für Videos/PNGs).
- **`snapshow.json` & portables ZIP-Paket**:
    - Automatisches Laden von `snapshow.json` aus dem Hauptordner (inkl. Einstellungen, Design-Farben, Schriftart, Sortierung, manueller Kapitel-Reihenfolgen, Favoriten, Kapitel-Titeln, Drehungen und ausgeblendeten Medien).
    - **Verlustfreier ZIP-Export & -Import** direkt im Tab *Medien* (alle Fotos, Videos inkl. ausgeblendeter Medien, Musik und `snapshow.json`, ohne Neukompression via `fflate`).
    - Direktes Zurückspeichern und standardmäßig aktives **Auto-Save** via File System Access API (Chrome/Edge) sowie **„Letzten Ordner wieder öffnen“** via IndexedDB.
- **PWA / Offline-Modus**: Installierbare Web-App mit Service Worker, Manifest, PNG-/SVG-Icons, In-App-Install-Button (inkl. iOS-Anleitung) und Offline-Indikator.
- **Tab-Einstellungen & Anleitung**: Aufgeräumter 5-Tab-Dialog (**Medien**, **Folien & Design**, **Ton & Video**, **Steuerung**, **Anleitung**) mit Phosphor Duotone Icons, ausgeblendetem Scrollbalken in der Tab-Leiste und deutlichem Hinweis auf 100 % lokale Verarbeitung ohne Upload.

### Geändert
- Doppelte Auswahlfelder (*Stil der Titelfolien* und *Bild- & Video-Rahmung*) zugunsten der Design-Presets entfernt.
- Codebasis einheitlich auf **4 Leerzeichen Einrückung** umgestellt.
- Repository-Dateien für Git vorbereitet (`.editorconfig`, `.prettierrc`, `.gitattributes`, erweitertes `.gitignore`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `LICENSE`).
