# Roadmap

Geplante und mögliche Weiterentwicklungen für **SnapShow**.

## Bereits in v1.0.0 umgesetzt

- [x] **PWA / Offline-Installation**: Installierbare App mit Service Worker, Icons und In-App-Installationshinweis.
- [x] **Ordner-Konfiguration (`snapshow.json`)**: Automatisches Einlesen, Export, direktes Zurückspeichern und optionales Auto-Save (Chrome/Edge) sowie Wiederöffnen des letzten Ordners via IndexedDB.
- [x] **EXIF-Aufnahmedatum**: Schnelles lokales Auslesen des JPEG-Aufnahmedatums aus den ersten 64 KB.
- [x] **Einzelmedien ausblenden (`H`) & um 90° drehen (`R`)**: Direkt während der Probe oder in der Übersicht, inklusive Sicherung in `snapshow.json`.
- [x] **Beamer-Feintuning, Folien-Shuffle, Einlass-Modus & Restzeit-Anzeige**.

## Kurzfristig

- [ ] **Individuelle Anzeigedauer pro Kapitel**: z. B. schnelles Highlight-Kapitel mit 3 s und Porträt-Kapitel mit 8 s pro Bild.
- [ ] **EXIF-Ort & Sortierung nach Aufnahmedatum**: Optional chronologische Reihenfolge unabhängig vom Dateinamen.
- [ ] **Manuelle Bild-Reihenfolge per Drag-and-Drop**: Einzelmedien innerhalb eines Kapitels direkt umsortieren.

## Mittelfristig

- [ ] **Eigene Presenter-Ansicht (Zweitbildschirm)**: Steuerfenster mit Vorschau auf die nächste Folie, Uhrzeit und Notizen auf dem Laptop, während der Beamer nur die reine Bühne zeigt.
- [ ] **Musik pro Kapitel**: Optional eigene Playlists oder Songs direkt aus dem jeweiligen Themenordner abspielen.
- [ ] **Frei belegbare Tastenkürzel**: Anpassbare Belegung für spezielle Funk-Presenter und Fernbedienungen.

## Langfristig

- [ ] **Kollagen & Split-View**: Zwei zeitlich zusammengehörige Hochkantfotos nebeneinander auf 16:9-Leinwänden darstellen.
- [ ] **Timeline-Vorschau & Highlight-Dauer**: Einzelne Lieblingsfotos gezielt länger anzeigen.
- [ ] **YAML-Konfiguration**: Optionale Unterstützung für `snapshow.yml` neben `snapshow.json`.
