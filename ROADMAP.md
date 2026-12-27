# Roadmap

Geplante und mögliche Weiterentwicklungen für **SnapShow**.

## Bereits in v1.0.0 umgesetzt

- [x] **PWA / Offline-Installation**: Installierbare App mit Service Worker, Icons, erweitertem Font-Cache und In-App-Installationshinweis.
- [x] **Kombinierbare Design-Presets**: *Titel & Kapitel* (*Kino-Akzent*, *Fotohintergrund*, *Minimalistisch*) mit Tailwind-Farben pro Stil und 4 Schriftarten sowie *Bilder & Videos* (*Kino-Blur*, *Schwarz pur*, *Galerie-Rahmen*).
- [x] **Kategorie-Hinweis auf Medienfolien**: Optional kleine Kapitel-Einblendung auf allen Bildern & Videos, passend zum aktiven Titel-Preset positioniert und gestaltet.
- [x] **Ordner-Konfiguration (`snapshow.json`)**: Automatisches Einlesen, Export, direktes Zurückspeichern, standardmäßig aktives Auto-Save (Chrome/Edge), Ordnername als Haupttitel sowie Wiederöffnen des letzten Ordners via IndexedDB.
- [x] **EXIF-Aufnahmedatum & Sortierung**: Schnelles lokales Auslesen des JPEG-Aufnahmedatums aus den ersten 64 KB zum Einblenden und chronologischen Sortieren innerhalb der Kapitel (inkl. Dateidatum-Fallback).
- [x] **Einzelmedien ausblenden (`H`) & um 90° drehen (`R`)**: Direkt während der Probe oder in der Übersicht, inklusive Sicherung in `snapshow.json`.
- [x] **Beamer-Feintuning, Folien-Shuffle, Einlass-Modus & Restzeit-Anzeige**.

## Kurzfristig

- [ ] **Individuelle Anzeigedauer pro Kapitel**: z. B. schnelles Highlight-Kapitel mit 3 s und Porträt-Kapitel mit 8 s pro Bild.
- [ ] **Beamer-Testbild**: Dezentes Ausrichtungsbild für Ränder, Helligkeit und Kontrast vor dem Event.
- [ ] **Manuelle Bild-Reihenfolge per Drag-and-Drop**: Einzelmedien innerhalb eines Kapitels direkt umsortieren.

## Mittelfristig

- [ ] **Eigene Presenter-Ansicht (Zweitbildschirm)**: Steuerfenster mit Vorschau auf die nächste Folie, Uhrzeit und Notizen auf dem Laptop, während der Beamer nur die reine Bühne zeigt.
- [ ] **Musik pro Kapitel**: Optional eigene Playlists oder Songs direkt aus dem jeweiligen Themenordner abspielen.
- [ ] **Frei belegbare Tastenkürzel**: Anpassbare Belegung für spezielle Funk-Presenter und Fernbedienungen.

## Langfristig

- [ ] **Kollagen & Split-View**: Zwei zeitlich zusammengehörige Hochkantfotos nebeneinander auf 16:9-Leinwänden darstellen.
- [ ] **Timeline-Vorschau & Highlight-Dauer**: Einzelne Lieblingsfotos gezielt länger anzeigen.
- [ ] **YAML-Konfiguration**: Optionale Unterstützung für `snapshow.yml` neben `snapshow.json`.
