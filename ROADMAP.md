# Roadmap

Planned and possible future improvements for **SnapShow**.

## Already Shipped in v1.0.0

- [x] **PWA / Offline Installation**: Installable app with Service Worker, icons, expanded font cache, and in-app install prompt.
- [x] **Bilingual UI (DE / EN)**: Browser language auto-detection (English fallback), `DE | EN` toggle in the settings header, and externalized `de.json` / `en.json` dictionaries including dynamic defaults, EXIF dates, and locale-aware sorting.
- [x] **Combinable Design Presets**: *Titles & Chapters* (*Cinema Accent*, *Photo Backdrop*, *Minimal*) with per-style Tailwind colors and 4 fonts, plus *Photos & Videos* (*Cinema Blur*, *Pure Black*, *Gallery Frame*).
- [x] **Category Badge on Media Slides**: Optional subtle chapter label on all photos and videos, styled and positioned to match the active title preset.
- [x] **Folder Configuration (`snapshow.json`)**: Auto-load, export, direct write-back, default auto-save (Chrome/Edge), root folder name as main title, and reopen last folder via IndexedDB.
- [x] **EXIF Capture Date & Sorting**: Fast local parsing of JPEG capture dates from the first 64 KB for display and chronological sorting inside chapters (with file date fallback).
- [x] **Hide (`H`) & 90° Rotate (`R`) Individual Media**: Right during rehearsal or inside the overview, saved inside `snapshow.json`.
- [x] **Projector Calibration & Test Pattern**: Safe area, brightness, contrast, alignment test pattern, slide shuffle, welcome mode, smooth fade-out at end, and remaining time estimate.
- [x] **Manual Ordering & Favorites**: Reorder media inside any chapter via drag-and-drop and mark favorites for double display duration (`2×`).
- [x] **Lossless ZIP Packaging**: Export and import the entire show folder (including hidden media, music, and `snapshow.json`) 100% locally in the browser via `fflate`.
- [x] **Clean 6-Tab Settings Dialog**: Single-word tabs (*Media*, *Slides*, *Design*, *Audio*, *Controls*, *Help*) plus live volume slider in the control bar.

## Planned for v1.1

- [x] **Presenter View (Second Screen)**: Control window on your laptop (`/?view=presenter`) showing current and next slide previews, clock, remaining time, progress, Play/Pause, Previous/Next, and blackout — synced locally via `BroadcastChannel` while the projector displays only the clean stage.
- [ ] **Custom Photo Captions**: Optional short captions per photo stored in `snapshow.json` without renaming files.
- [ ] **Per-Chapter Music**: Optional chapter-specific audio tracks or playlists stored inside individual subfolders with smooth crossfading.
- [ ] **Pre-Show Media Check**: Compact notice in the *Media* tab if any video codecs cannot play in the current browser or if files are unusually large *(local duplicate & coarse blur check already added)*.

## Later / Optional

- [ ] **Countdown on Welcome Slide**: Optional timer or target start time on the paused intro slide (e.g. *“Starting in 04:32”*) with automatic start.
- [ ] **Live Zoom / Detail View**: Temporarily zoom into and pan around a photo during a presentation via keyboard or scroll wheel.
- [ ] **Logo / Watermark & Outro QR Code**: Subtle local logo overlay and an optional locally generated QR code on the closing slide.
- [ ] **Customizable Keyboard Shortcuts**: Remappable bindings for specialized wireless presenters and remotes.
- [ ] **Dark & Light Mode**: Switchable theme for the settings dialog, overview, and menus (with system preference detection) while keeping the projector stage optimized for dark rooms.
