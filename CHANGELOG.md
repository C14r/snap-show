# Changelog

All notable changes to **SnapShow** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] - 2026-12-27 (Pre-release)

### Added
- **Folder Import & Drag-and-Drop**: Recursive loading of root folders or multiple parallel chapter folders with locale-aware natural sorting (`Intl.Collator`). The opened root folder name is used automatically as the main title (unless `snapshow.json` provides one).
- **Chapter Management**: Enable/disable chapters, strip numeric prefixes (`01_`, `02-`), rename inline, and reorder via drag-and-drop or arrow buttons.
- **Combinable Design Presets**:
    - **Titles & Chapters**: *Cinema Accent*, *Photo Backdrop*, and *Minimal* with live mini-previews and **Tailwind CSS color swatches** for accent and text colors (saved per style, with reset).
    - **Photos & Videos**: *Cinema Blur* (soft ambient backdrop + zoom), *Pure Black* (calm & distraction-free), and *Gallery Frame* (crisp mat border compatible with 90° rotation and safe area).
- **Global Font Selection**: Four font styles across all titles and category badges — **Modern** (`Outfit`), **Editorial Serif** (`Playfair Display`), **Condensed** (`Oswald`), and **Typewriter** (`IBM Plex Mono`) — with live previews and offline font caching.
- **Category Label on All Photos & Videos**: Optional subtle chapter badge on media slides, automatically matching the active title preset's style, font, colors, and position (*top left*, *bottom left*, or *bottom right*). Avoids duplicate chapter names with *“Chapter & filename”*.
- **Stage & Display**: Double-buffered A/B stage with crossfade, zoom fade, slide, and hard cut transitions; Ken Burns zoom; blurred backdrop for portrait media; and optional filename/caption overlay.
- **Intro, Chapter & Outro Slides**: Media counters, optional loop mode, smooth fade-out at end, and **welcome mode** (start slide paused with background music until `Space`).
- **Music & Video Audio Ducking**: Playlist with shuffle, loop, fade, and track skip (`S`); automatic preloading of upcoming images and videos; and three video audio modes (ducking, pause music, mute video).
- **Position Preservation**: “Apply changes” keeps the current slide and music position during an active show; “Restart” explicitly begins from slide 1.
- **Projector Comfort & Calibration**: Screen Wake Lock against sleep, blackout mode (`B`), slide & chapter overview (`G`), safe-area margin (`0–8%`) against overscan, brightness and contrast sliders, alignment test pattern, overall progress bar with remaining time, configurable wireless presenter mode (`PageUp`/`PageDown`), stage edge click navigation, and double-click fullscreen.
- **Live Media Curation**:
    - **90° Rotation** (`R` / `Shift+R`, control bar button, and overview) with accurate aspect-ratio scaling and zero conflict with Ken Burns.
    - **Hide** (`H` or control bar button) with a restore list in the *Media* tab.
    - **Manual Ordering & Favorites**: Drag-and-drop media reordering per chapter in the overview plus favorites (`*` / `L`) with `2×` display duration.
- **Slide Shuffle**: Deterministic shuffling per chapter or across all media (with *Reshuffle* button).
- **EXIF Capture Date & Sorting**: Zero-dependency parsing of JPEG capture dates and timestamps from the first 64 KB with subtle bottom-left display and optional **chronological sorting per chapter** (file date fallback for videos/PNGs).
- **`snapshow.json` & Lossless ZIP Package**:
    - Automatic loading of `snapshow.json` from the root folder (including settings, design colors, font, sorting, manual chapter orders, favorites, chapter titles, rotations, and hidden media).
    - **Lossless ZIP export & import** directly in the *Media* tab (all photos, videos including hidden ones, music, and `snapshow.json`, packed without re-compression via `fflate`).
    - Direct write-back and default **auto-save** via the File System Access API (Chrome/Edge), plus **“Recent folder”** reopening via IndexedDB.
- **Bilingual UI (English & German)**: Externalized `src/i18n/en.json` and `src/i18n/de.json` dictionaries with browser-language auto-detection (English fallback), a `DE | EN` toggle in the settings header, and dynamic switching of untouched default titles, EXIF date formats, counts, and sorting collators.
- **PWA / Offline Mode**: Installable web app with Service Worker, manifest, PNG/SVG icons, in-app install button (including iOS instructions), and offline indicator.
- **Tabbed Settings & Help**: Clean 6-tab dialog (**Media**, **Slides**, **Design**, **Audio**, **Controls**, **Help**) with Phosphor Duotone icons, hidden tab-bar scrollbar, and clear 100% local privacy messaging.

### Changed
- Replaced duplicate dropdowns (*Title Slide Style* and *Media Framing*) with combinable design presets.
- Standardized codebase formatting to **4-space indentation**.
- Prepared repository files and English documentation (`.editorconfig`, `.prettierrc`, `.gitattributes`, expanded `.gitignore`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `LICENSE`).
