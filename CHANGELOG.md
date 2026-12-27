# Changelog

Alle wesentlichen Änderungen an **SnapShow** werden in dieser Datei festgehalten.
Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/).

## [1.0.0] - 2026-12-27 (Vorabstand / noch nicht veröffentlicht)

### Hinzugefügt
- **Ordner-Import & Drag-and-Drop**: Rekursives Einlesen ganzer Hauptordner oder mehrerer paralleler Themenordner mit natürlicher deutscher Sortierung (`Intl.Collator`).
- **Themenverwaltung**: Kapitel aktivieren/deaktivieren, Präfixe (`01_`, `02-`) entfernen, inline umbenennen sowie per Drag-and-Drop und Pfeiltasten umsortieren.
- **Bühne & Darstellung**: Doppelgepufferte A/B-Bühne mit Crossfade, Zoom-Fade, Slide und hartem Schnitt, Ken-Burns-Zoom, Blur-Hintergrund für Hochkantmedien sowie optionaler Dateinamen-/Untertitel-Einblendung.
- **Intro-, Kapitel- & Outro-Folien**: Drei Stilvarianten, Medienzähler, optionaler Endlos-Modus sowie **Einlass-Modus** (pausiertes Startbild mit Hintergrundmusik bis zum Start per `Leertaste`).
- **Musik & Video-Audio-Ducking**: Playlist mit Shuffle, Loop, Fade und Titelsprung (`S`), automatisches Vorladen kommender Bilder und Videos sowie drei Tonmodi für Videos (Ducking, Pause, Stumm).
- **Positionserhalt**: „Änderungen übernehmen“ behält während einer laufenden Präsentation die aktuelle Folie und Musikposition bei; „Neu starten“ beginnt bewusst bei Folie 1.
- **Beamer-Komfort & Feintuning**: Screen Wake Lock gegen Standby, Blackout-Modus (`B`), Folien- und Kapitelübersicht (`G`), Safe-Area-Rand (`0–8 %`) gegen Overscan, Helligkeits- und Kontrastregler, Gesamtfortschrittsbalken mit Restzeit-Anzeige, umschaltbarer Funk-Presenter-Modus (`Bild↑`/`Bild↓`), Bühnen-Klicknavigation und Doppelklick-Vollbild.
- **Medienpflege live in der Show**:
    - **90°-Drehen** (`R` / `Umschalt+R`, Button in der Steuerleiste sowie in der Übersicht) mit passgenauer Seitenverhältnis-Skalierung und ohne Konflikt mit Ken Burns.
    - **Ausblenden** (`H` oder Button in der Steuerleiste) mit Wiederherstellen-Liste im Tab *Medien*.
- **Folien-Zufallswiedergabe**: Deterministisches Mischen pro Kapitel oder über alle Medien hinweg (inkl. *Neu mischen*).
- **EXIF-Aufnahmedatum**: Zero-Dependency-Auslesen von JPEG-Aufnahmedaten aus den ersten 64 KB mit dezenter Einblendung unten links.
- **`snapshow.json` & Presets**:
    - Benannte Presets lokal im Browser speichern sowie `.json`-Export/-Import.
    - Automatisches Laden von `snapshow.json` aus dem Hauptordner (inkl. Einstellungen, Kapitel-Titeln, Drehungen und ausgeblendeten Medien).
    - Direktes Zurückspeichern und optionales **Auto-Save** via File System Access API (Chrome/Edge) sowie **„Letzten Ordner wieder öffnen“** via IndexedDB.
- **PWA / Offline-Modus**: Installierbare Web-App mit Service Worker, Manifest, PNG-/SVG-Icons, In-App-Install-Button (inkl. iOS-Anleitung) und Offline-Indikator.
- **Tab-Einstellungen & Anleitung**: Aufgeräumter 5-Tab-Dialog (**Medien**, **Folien & Design**, **Ton & Video**, **Steuerung & Presets**, **Anleitung**) mit Phosphor Duotone Icons und ausgeblendetem Scrollbalken in der Tab-Leiste.

### Geändert
- Codebasis einheitlich auf **4 Leerzeichen Einrückung** umgestellt.
- Repository-Dateien für Git vorbereitet (`.editorconfig`, `.prettierrc`, `.gitattributes`, erweitertes `.gitignore`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `LICENSE`).
