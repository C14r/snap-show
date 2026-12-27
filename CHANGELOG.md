# Changelog

Alle wesentlichen Änderungen an **SnapShow** werden in dieser Datei festgehalten.
Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/).

## [Unreleased]

### Geändert
- Codebasis einheitlich auf **4 Leerzeichen Einrückung** umgestellt.
- Repository-Dateien für Git ergänzt (`.editorconfig`, `.prettierrc`, `.gitattributes`, erweitertes `.gitignore`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`).

## [1.0.0] - 2026-12-27

### Hinzugefügt
- **Ordner-Import & Drag-and-Drop**: Rekursives Einlesen ganzer Hauptordner oder mehrerer paralleler Themenordner mit natürlicher deutscher Sortierung (`Intl.Collator`).
- **Themenverwaltung**: Kapitel aktivieren/deaktivieren, Präfixe (`01_`, `02-`) entfernen, inline umbenennen sowie per Drag-and-Drop und Pfeiltasten umsortieren.
- **Bühne & Darstellung**: Doppelgepufferte A/B-Bühne mit Crossfade, Zoom-Fade, Slide und hartem Schnitt, Ken-Burns-Zoom, Blur-Hintergrund für Hochkantmedien sowie optionaler Dateinamen-/Untertitel-Einblendung.
- **Intro-, Kapitel- & Outro-Folien**: Drei Stilvarianten, Medienzähler sowie Option für Endlos-Wiederholung oder automatisches Stoppen am Ende.
- **Musik & Video-Audio-Ducking**: Playlist mit Shuffle, Loop, Fade und Titelsprung (`S`), automatisches Vorladen kommender Bilder und Videos sowie drei Tonmodi für Videos (Ducking, Pause, Stumm).
- **Positionserhalt**: „Änderungen übernehmen“ behält während einer laufenden Präsentation die aktuelle Folie und Musikposition bei; „Neu starten“ beginnt bewusst bei Folie 1.
- **Beamer-Komfort**: Screen Wake Lock gegen Standby, Blackout-Modus (`B`), Folien- und Kapitelübersicht (`G`), geschätzte Gesamtlaufzeit inkl. ausgelesener Videolängen, umschaltbarer Funk-Presenter-Modus (`Bild↑`/`Bild↓`), Bühnen-Klicknavigation und Doppelklick-Vollbild.
- **Presets**: Speichern, Laden und Löschen benannter Presets im Browser sowie JSON-Export und -Import.
- **Tab-Einstellungen & Anleitung**: Aufgeräumter 5-Tab-Dialog (**Medien**, **Folien & Design**, **Ton & Video**, **Steuerung & Presets**, **Anleitung**) mit Phosphor Duotone Icons und ohne störenden Scrollbalken an der Tab-Leiste.
