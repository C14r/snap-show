# SnapShow

Local photo and video slideshow player for projectors, TVs, and laptops — **100% local on your device**, installable as an offline PWA, with no uploads and no server required.

SnapShow turns local folder structures into calm, chapter-based presentations with combinable design presets, customizable fonts and colors, smooth transitions, background music, video audio ducking, projector calibration, and direct folder configuration (`snapshow.json`).

**Live App:** [Open SnapShow](https://ais-pre-yrpmyaxcamiqbo3lhulhib-525855894930.europe-west1.run.app)

## Features

- **Automatic Chapter Detection & Main Title**: Subfolders are read via folder picker, direct write access (Chrome/Edge), or drag-and-drop and sorted naturally (`1, 2, 10`). The root folder name is used automatically as the main title (unless `snapshow.json` defines a custom one).
- **Reopen Recent Folder**: In Chrome and Edge, the last opened directory handle is stored locally in IndexedDB so reopening it takes a single click next time.
- **Bilingual UI (English & German)**: Automatically detects the browser language on first launch (falling back to English) with a `DE | EN` toggle right in the settings dialog header. Untouched default texts, chapter counts, EXIF dates, and sorting collators switch dynamically.
- **Combinable Design Presets**:
    - **Titles & Chapters**: *Cinema Accent*, *Photo Backdrop*, and *Minimal* with **Tailwind CSS color swatches** for accent and text colors (saved per style, with reset).
    - **Photos & Videos**: *Cinema Blur* (ambient backdrop + gentle zoom), *Pure Black* (calm & distraction-free), and *Gallery Frame* (crisp mat border compatible with 90° rotation and safe area).
    - **Global Font**: *Modern* (`Outfit`), *Editorial Serif* (`Playfair Display`), *Condensed* (`Oswald`), and *Typewriter* (`IBM Plex Mono`) — all cached for offline PWA use.
    - **Category Label on Media Slides**: Optional subtle chapter badge on all photos and videos, styled and positioned automatically to match the active title preset (*top left*, *bottom left*, or *bottom right*).
- **Flexible Chapter & Media Management**:
    - Enable/disable chapters, rename inline, strip numeric prefixes (`01_`, `02-`), and reorder via drag-and-drop or arrow buttons.
    - Sort items within chapters by **filename (`1, 2, 10`)** or chronologically by **EXIF capture date** (with file modified date fallback for videos/PNGs).
    - Manual per-chapter drag-and-drop ordering and **favorites (`2×` display duration)** right in the slide overview.
    - Hide individual photos/videos during rehearsal with **`H`** (restorable in the *Media* tab) without deleting files from disk.
    - Losslessly rotate sideways photos/videos by 90° with **`R`** (or `Shift+R`), the control bar, or the slide overview.
- **Intro, Chapter & Outro Slides**: Media counters, optional loop mode, smooth fade-out at the end, and **welcome mode** (start slide paused with background music playing).
- **Transitions, Shuffle & Display**: Crossfade, zoom fade, slide, or hard cut; Ken Burns zoom; deterministic slide shuffle (per chapter or global); blurred backdrop for portrait media; filename/caption overlay; and optional **EXIF capture date** (JPEG, read locally from the first 64 KB).
- **Projector Calibration & Test Pattern**: Safe-area margin (`0–8%`) against TV/projector overscan, brightness and contrast sliders, and a built-in alignment test pattern.
- **Music & Video Ducking**: Playlist with shuffle, loop, smooth fade, and track skip (`S`). During videos, background music can smoothly duck, pause, or keep playing while the video is muted.
- **Live Controls for Projectors & TVs**:
    - Overall progress bar and remaining time estimate in the control bar
    - Live volume slider and slide overview (`G`) with quick rotation and reordering
    - Position preservation when applying setting changes mid-show
    - Keep screen awake (Screen Wake Lock API)
    - Blackout mode (`B`) for spontaneous announcements
    - Configurable wireless presenter behavior for `PageUp` / `PageDown`
    - Left/right click stage navigation & double-click fullscreen
- **`snapshow.json` & Lossless ZIP Package**:
    - Any `snapshow.json` in the root folder is detected and loaded automatically (including settings, design colors, font, sorting, manual chapter orders, favorites, chapter titles, rotations, and hidden media).
    - **Lossless ZIP export & import** directly in the *Media* tab: pack the entire folder (all photos and videos including hidden files, music, and `snapshow.json`) without re-compression via `fflate`, and reopen it via button or drag-and-drop — 100% locally in the browser.
    - In Chrome/Edge, direct write-back and default **auto-save** for `snapshow.json` via the File System Access API (one-click download fallback in other browsers).
- **PWA / Offline Support**: Installable on desktop, Android, and iOS (with in-app install button and offline indicator). Media files stream straight from disk instead of loading completely into RAM.

## Folder Structure

```text
SummerTrip_2026/
├── 01_Arrival/          → Chapter “Arrival”
├── 02_Beach/            → Chapter “Beach”
├── 03_Highlights/       → Chapter “Highlights”
├── music/               → Background playlist (also “musik” or “audio”)
└── snapshow.json        → Optional folder configuration (auto-loaded)
```

Files placed directly in the root folder are grouped into **General**. You can also drag and drop multiple chapter folders or a complete `.zip` show straight into the window.

### Supported Formats

| Type   | Extensions                                         |
| ------ | -------------------------------------------------- |
| Images | `JPG`, `JPEG`, `PNG`, `WebP`, `GIF`, `BMP`, `AVIF` |
| Videos | `MP4`, `WebM`, `MOV`                               |
| Audio  | `MP3`, `M4A`, `WAV`, `OGG`, `FLAC`                 |

## Keyboard Shortcuts & Controls

| Key                | Action                                                              |
| ------------------ | ------------------------------------------------------------------- |
| `Space`            | Play / pause (also exits blackout & welcome mode)                   |
| `←` / `→`          | Previous / next photo or video                                      |
| `N` / `P`          | Next / previous chapter                                             |
| `PgUp` / `PgDn`    | Wireless presenter (slide or chapter, configurable)                 |
| `R` / `Shift+R`    | Rotate current item 90° clockwise / counter-clockwise               |
| `*` / `L`          | Toggle favorite (`2×` duration)                                     |
| `H`                | Hide current item (restorable in *Media*)                           |
| `B`                | Toggle blackout                                                     |
| `G`                | Open / close slide & chapter overview                               |
| `S`                | Skip to next music track                                            |
| `F`                | Toggle fullscreen                                                   |
| `M`                | Mute / unmute audio                                                 |
| `E`                | Open / close settings                                               |
| `Esc`              | Close overview, exit blackout, or close settings                    |

You can also **double-click the stage** to toggle fullscreen.

## Local Development

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Type-checking and production build:

```bash
npm run lint
npm run build
npm run preview
```

## Privacy

All photos, videos, EXIF metadata, and audio files are processed exclusively on your device. **Nothing is uploaded** to any server. Only preferences (including the chosen UI language), chapter overrides, rotations, favorites, manual orders, and hidden media references are saved in `localStorage` or `snapshow.json` — never media files. In Chrome and Edge, the last opened directory handle is also stored locally in IndexedDB.

## Tech Stack

- React 19 & TypeScript
- Vite 8 & `vite-plugin-pwa`
- Tailwind CSS v4
- Phosphor Icons (Duotone)
- `fflate` (local store-mode ZIP archives)

## More Documentation

- [CHANGELOG.md](./CHANGELOG.md) — Version history
- [ROADMAP.md](./ROADMAP.md) — Planned improvements

## License

Released under the [Apache-2.0 License](./LICENSE).
