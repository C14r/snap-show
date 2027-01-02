# SnapShow

Local photo and video slideshow player for projectors, TVs, and laptops — **100% local on your device**, installable as an offline PWA, with no uploads and no server required.

SnapShow turns local folder structures into calm, chapter-based presentations with combinable design presets, customizable fonts and colors, smooth transitions, background music, video audio ducking, projector calibration, a full Presenter View with notes (`notes.md`), and direct folder configuration (`snapshow.json`).

**Live App:** [Open SnapShow](https://snapshow.ai.studio/)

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
    - Add optional **custom captions** per photo or video in the slide overview or Presenter View (saved in `snapshow.json` and always shown on stage when set).
- **Intro, Chapter & Outro Slides**: Media counters, optional loop mode, smooth fade-out at the end, and **welcome mode** (start slide paused with background music playing).
- **Transitions, Shuffle & Display**: Crossfade, zoom fade, slide, or hard cut; Ken Burns zoom; deterministic slide shuffle (per chapter or global); blurred backdrop for portrait media; filename/caption overlay; and optional **EXIF capture date** (JPEG, read locally from the first 64 KB).
- **Projector Calibration & Test Pattern**: Safe-area margin (`0–8%`) against TV/projector overscan, brightness and contrast sliders, and a built-in alignment test pattern.
- **Music, Per-Chapter Audio & Video Ducking**: Main playlist with shuffle, loop, smooth fade, and track skip (`S`), plus optional **per-chapter audio** placed directly inside a chapter folder or a `musik/` / `music/` subfolder inside it (crossfades smoothly and resumes the main playlist seamlessly). During videos, background music can smoothly duck, pause, or keep playing while the video is muted.
- **Live Controls for Projectors & TVs**:
    - Overall progress bar and remaining time estimate in the control bar
    - Live volume slider and slide overview (`G`) with quick rotation and reordering
    - Position preservation when applying setting changes mid-show
    - Keep screen awake (Screen Wake Lock API)
    - Blackout mode (`B`) for spontaneous announcements
    - Configurable wireless presenter behavior for `PageUp` / `PageDown`
    - Left/right click stage navigation & double-click fullscreen
- **Expanded Presenter View (Second Screen)**:
    - Opens in a separate tab synchronized locally via `BroadcastChannel` — no menus on the projector.
    - Full playback and media controls (play/pause, previous/next slide & chapter, blackout, favorite, rotate 90°, hide).
    - Direct chapter & slide jump strip with search and expandable grid view.
    - Complete music deck (volume, mute, previous/next track, current track title).
    - Remote projector controls for slide overview, alignment test pattern, and fullscreen (if permitted by browser gesture rules).
    - Per-slide **presenter notes** in a calm **Read** mode by default, with a quick switch to **Edit** and inline save/load buttons.
- **Presenter Notes (`notes.md`)**:
    - Stored separately from `snapshow.json` as a human-readable Markdown file (`notes.md`) so scripts stay easy to write, share, and version in any text editor.
    - Loaded automatically from opened folders and ZIP archives (`moderation.md` is also recognized; legacy `presenterNotes` inside `snapshow.json` still load as a fallback).
    - Auto-saved directly in writable folders (Chrome/Edge) and included in ZIP exports.
    - Import & export available in both *Media → Save & Share* and directly inside the Presenter View — with a **Merge / Replace** choice when notes already exist and a quick match/unmatched summary.
- **Save & Share (`Media` Tab)**:
    - Split clearly into three rows: **Complete ZIP** (all photos, videos including hidden files, music, settings, and notes in one lossless archive), **Settings** (`snapshow.json`), and **Presenter notes** (`notes.md`).
    - In Chrome/Edge, direct write-back and default **auto-save** via the File System Access API (one-click download fallback in other browsers).
- **PWA / Offline Support**: Installable on desktop, Android, and iOS (with in-app install button and offline indicator). Media files stream straight from disk instead of loading completely into RAM.

## Folder Structure

```text
SummerTrip_2026/
├── 01_Arrival/          → Chapter “Arrival” (optional chapter audio directly here or in “musik/”)
├── 02_Beach/            → Chapter “Beach”
├── 03_Highlights/       → Chapter “Highlights”
├── music/               → Main background playlist (also “musik” or “audio”)
├── snapshow.json        → Optional folder configuration (auto-loaded)
└── notes.md             → Optional presenter notes (auto-loaded; “moderation.md” also supported)
```

Files placed directly in the root folder are grouped into **General**. You can also drag and drop multiple chapter folders or a complete `.zip` show straight into the window.

### Presenter Notes Format (`notes.md`)

Chapters are marked with `##` and individual slides with `###` (using the exact filename, or `Intro`, `Outro`, `Title`, or `Route`):

```markdown
## 01_Arrival

### Intro
Welcome everyone!

### 001_airport.jpg
- Mention the early **6 AM** flight
- [PAUSE] Wait for questions before continuing
> Optional quiet reminder for the speaker
```

Supported formatting in the Presenter View reader includes **bold** (`**text**`), *italic* (`*text*`), inline `code`, bullet and numbered lists, blockquotes (`>`), horizontal rules (`---`), and highlighted stage cues (`[PAUSE]`, `[TIPP]`, `[HINWEIS]`, `[NOTE]`, `[CUE]`, `[STOP]`).

### Supported Formats

| Type   | Extensions                                         |
| ------ | -------------------------------------------------- |
| Images | `JPG`, `JPEG`, `PNG`, `WebP`, `GIF`, `BMP`, `AVIF` |
| Videos | `MP4`, `WebM`, `MOV`                               |
| Audio  | `MP3`, `M4A`, `WAV`, `OGG`, `FLAC`                 |
| Notes  | `MD` (`notes.md`, `moderation.md`)                 |

## Presenter View

Open the Presenter View on your laptop via the **Presenter** button in the control bar, under **Controls → Second Screen**, or directly at `/?view=presenter` while SnapShow stays open on the projector tab. Both tabs synchronize locally through `BroadcastChannel` — nothing leaves your device.

- **Previews & Timing**: Large current slide, upcoming slide preview, live clock, and remaining show time.
- **Direct Navigation**: Filterable chapter & slide jump strip with instant search and an expandable thumbnail grid.
- **Full Live Controls**: Play/pause, previous/next slide and chapter, blackout, favorite (`2×`), rotate 90°, and hide right from the console.
- **Music Deck**: Volume slider, mute toggle, previous/next track buttons, and current track title.
- **Remote Projector Controls**: Toggle the slide overview, alignment test pattern, and fullscreen remotely *(note: some browsers block remote fullscreen without a click/key press in the projector tab — SnapShow shows a short notice if that happens)*.
- **Speaker Notes**: Opens in a calm **Read** mode by default; switch to **Edit** to write or adjust notes with automatic saving, plus inline load/save buttons for `notes.md`.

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

All photos, videos, EXIF metadata, audio files, and presenter notes are processed exclusively on your device. **Nothing is uploaded** to any server. Only preferences (including the chosen UI language), chapter overrides, rotations, favorites, manual orders, and hidden media references are saved in `localStorage` or `snapshow.json` — and presenter notes in `notes.md` — never media files. In Chrome and Edge, the last opened directory handle is also stored locally in IndexedDB.

## More Documentation

- [CHANGELOG.md](./CHANGELOG.md) — Version history
- [ROADMAP.md](./ROADMAP.md) — Planned improvements

## License

Released under the [Apache-2.0 License](./LICENSE).
