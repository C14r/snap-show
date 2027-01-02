# Changelog

All notable changes to **SnapShow** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.1.0] - 2027-01-02

### Added
- **Custom Photo Captions**: Optional captions per photo or video editable inline in both the **Slide Overview** and **Presenter View**. Custom captions are always displayed on stage whenever present (replacing raw filenames) and are persisted in `snapshow.json` (including ZIP remapping and auto-save).
- **Per-Chapter Music**: Automatic recognition of chapter-specific audio files placed directly inside a chapter folder or inside a `musik/` / `music/` / `audio/` subfolder within it. Switches with smooth dual-deck crossfading and resumes the main playlist seamlessly at its previous track and playback position for chapters without custom music.
- **Expanded Presenter View (`/?view=presenter`)**: Upgraded second-screen control console with full control-bar parity (play/pause, slide & chapter navigation, blackout, favorite, 90° rotate, hide), searchable chapter & slide jump strip with expandable grid view, complete music deck (volume, mute, previous/next track, current track title), and remote projector controls for slide overview, alignment test pattern, and fullscreen (with clear notice if blocked by browser gesture rules).
- **Presenter Notes (`notes.md`)**: Per-slide speaker notes stored separately as human-readable Markdown (`notes.md`, with `moderation.md` supported on import), automatically loaded from folders and ZIP archives and saved back in writable folders (Chrome/Edge) and ZIP exports. Includes a formatted **Read** view (bold, italic, inline code, lists, blockquotes, dividers, and highlighted cues like `[PAUSE]`, `[TIPP]`, `[HINWEIS]`, `[NOTE]`, `[CUE]`, `[STOP]`), an **Edit** mode, and import/export with **Merge / Replace** choice and match/unmatched summary in both *Media* and Presenter View.
- **In-App Help for Presenter View & Notes**: Added `notes.md` to the folder tree and a dedicated *Presenter View & Speaker Notes* guide section in the *Help* tab (German & English).

### Changed
- **Storage Separation**: Stopped writing `presenterNotes` into `snapshow.json` in favor of `notes.md`, while preserving read compatibility with legacy `snapshow.json` notes when no `notes.md` is present.
- **Cleaner Presenter Notes UX**: Notes now always open in **Read** mode by default; removed redundant Markdown syntax hints and verbose placeholder text, moving the compact *Saved* indicator into the notes header.
- **Split Save & Share Section**: Divided *Media → Save & Share* into three clear rows (**Complete ZIP**, **Settings**, **Presenter notes**) with plain, end-user-friendly wording instead of technical filenames and jargon.
- **Documentation**: Updated `README.md` (added Presenter View and `notes.md` guides, updated live URL to `https://snapshow.ai.studio/`, removed Tech Stack section), `ROADMAP.md`, and `CHANGELOG.md`.
- **Dynamic Copyright Year**: Replaced hardcoded `2026` with the current year automatically in the settings header and *Help* tab footer.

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
