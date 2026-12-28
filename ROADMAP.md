# Roadmap

Geplante und mögliche Weiterentwicklungen für **SnapShow**.

## Bereits in v1.0.0 umgesetzt

- [x] **PWA / Offline-Installation**: Installierbare App mit Service Worker, Icons, erweitertem Font-Cache und In-App-Installationshinweis.
- [x] **Kombinierbare Design-Presets**: *Titel & Kapitel* (*Kino-Akzent*, *Fotohintergrund*, *Minimalistisch*) mit Tailwind-Farben pro Stil und 4 Schriftarten sowie *Bilder & Videos* (*Kino-Blur*, *Schwarz pur*, *Galerie-Rahmen*).
- [x] **Kategorie-Hinweis auf Medienfolien**: Optional kleine Kapitel-Einblendung auf allen Bildern & Videos, passend zum aktiven Titel-Preset positioniert und gestaltet.
- [x] **Ordner-Konfiguration (`snapshow.json`)**: Automatisches Einlesen, Export, direktes Zurückspeichern, standardmäßig aktives Auto-Save (Chrome/Edge), Ordnername als Haupttitel sowie Wiederöffnen des letzten Ordners via IndexedDB.
- [x] **EXIF-Aufnahmedatum & Sortierung**: Schnelles lokales Auslesen des JPEG-Aufnahmedatums aus den ersten 64 KB zum Einblenden und chronologischen Sortieren innerhalb der Kapitel (inkl. Dateidatum-Fallback).
- [x] **Einzelmedien ausblenden (`H`) & um 90° drehen (`R`)**: Direkt während der Probe oder in der Übersicht, inklusive Sicherung in `snapshow.json`.
- [x] **Beamer-Feintuning & Testbild**: Safe Area, Helligkeit, Kontrast, Ausrichtungs-Testbild, Folien-Shuffle, Einlass-Modus, sanftes Ausblenden am Ende & Restzeit-Anzeige.
- [x] **Manuelle Bild-Reihenfolge & Favoriten**: Einzelmedien innerhalb eines Kapitels per Drag-and-Drop umsortieren sowie Favoriten mit doppelter Anzeigedauer (`2×`).
- [x] **Verlustfreies ZIP-Paket**: Export und Import des gesamten Show-Ordners (inkl. ausgeblendeter Medien, Musik und `snapshow.json`) 100 % lokal im Browser via `fflate`.
- [x] **Übersichtliche 6-Tab-Einstellungen**: Einwort-Tabs (*Medien*, *Folien*, *Design*, *Ton*, *Steuerung*, *Anleitung*) sowie Live-Lautstärkeregler in der Steuerleiste.

## Geplant / Ideen für v1.1

- [ ] **Presenter-Ansicht (Zweitbildschirm)**: Steuerfenster auf dem Laptop mit aktueller und nächster Folie, Uhrzeit, Restzeit, Kapitel-Sprung und Blackout – lokal im Browser über `BroadcastChannel`, während der Beamer nur die reine Bühne zeigt.
- [ ] **Countdown auf der Einlass-Folie**: Optionaler Timer oder Zielzeit auf dem pausierten Startbild (z. B. *„Beginn in 04:32“*) mit automatischem Start.
- [ ] **Echte Bildunterschriften**: Optionale kurze Texte pro Foto in `snapshow.json` hinterlegen, ohne Dateien umbenennen zu müssen.
- [ ] **Live-Zoom / Detailansicht**: Während der Show per Taste oder Mausrad kurz in ein Bild hineinzoomen und den Ausschnitt verschieben.
- [ ] **Musik pro Kapitel**: Optional eigene Audiodateien oder Playlists direkt aus dem jeweiligen Themenordner abspielen und sanft überblenden.
- [ ] **Logo / Wasserzeichen & Outro-QR-Code**: Lokales Logo dezent einblenden sowie optional einen lokal generierten QR-Code auf der Schlussfolie anzeigen.
- [ ] **Medien-Check vor der Show**: Kompakter Hinweis im Tab *Medien*, falls einzelne Videocodecs im Browser nicht abspielbar sind oder Dateien extrem groß sind.

## Später / Optional

- [ ] **Englische Oberfläche (DE / EN)**: Sprachumschalter für internationale GitHub-Nutzer.
- [ ] **Frei belegbare Tastenkürzel**: Anpassbare Belegung für spezielle Funk-Presenter und Fernbedienungen.
- [ ] **YAML-Konfiguration**: Optionale Unterstützung für `snapshow.yml` neben `snapshow.json`.
