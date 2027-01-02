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

## v1.1

- [x] **Expanded Presenter View (Second Screen)**: Control window on your laptop (`/?view=presenter`) with current and next slide previews, clock, remaining time, full control bar parity (chapter, slide, blackout, favorite, rotate 90°, hide), searchable chapter & slide jump strip with expandable grid, full music deck (volume, mute, track skip, title), and remote projector controls for overview, test pattern, and fullscreen — synced locally via `BroadcastChannel`.
- [x] **Presenter Notes (`notes.md`)**: Human-readable Markdown notes saved separately from `snapshow.json` (with legacy fallback), auto-loaded/auto-saved in folders and ZIPs (`moderation.md` also recognized), Read/Edit toggle in Presenter View (defaulting to Read mode with safe formatting and cue callouts), plus import (Merge / Replace + match report) and export in both *Media* and Presenter View.
- [x] **Split Save & Share Section**: Clean three-row layout in the *Media* tab (**Complete ZIP**, **Settings**, **Presenter notes**) with plain, end-user-friendly wording.
- [x] **Pre-Show Media Check**: Compact notice in the *Media* tab for exact/similar duplicates, coarse blur, unplayable video codecs in the current browser, and unusually large files.
- [x] **Custom Photo Captions**: Optional short captions per photo/video edited in Slide Overview or Presenter View, always shown on stage when set, and stored in `snapshow.json` without renaming files.
- [x] **Per-Chapter Music**: Optional chapter-specific audio tracks stored directly in a chapter folder or in `musik/` / `music/` / `audio/` inside it, with smooth crossfading and seamless resume of the main playlist.

## Later / Optional

- [ ] **Countdown on Welcome Slide**: Optional timer or target start time on the paused intro slide (e.g. *“Starting in 04:32”*) with automatic start.
- [ ] **Live Zoom / Detail View**: Temporarily zoom into and pan around a photo during a presentation via keyboard or scroll wheel.
- [ ] **Logo / Watermark & Outro QR Code**: Subtle local logo overlay and an optional locally generated QR code on the closing slide.
- [ ] **Customizable Keyboard Shortcuts**: Remappable bindings for specialized wireless presenters and remotes.
- [ ] **Dark & Light Mode**: Switchable theme for the settings dialog, overview, and menus (with system preference detection) while keeping the projector stage optimized for dark rooms.
