# 🌸 Her Garden: "she loves flowers… so I coded her a garden that never wilts"

A 20-second 3D reel made **entirely with code** using React + Three.js (React Three Fiber).

- The camera spirals down from the sky into a valley of flowers.
- Golden hour turns into sunset, then a blue night with stars and a rising moon.
- 950 real flowers (rose, peony, tulip, ranunculus, marigold, lotus, lavender, mogra) each turn into a **glowing night twin**.
- 200,000 blades of grass grow in tufts.
- At the end, the **fireflies fly in and write "for you"** in the air, with little glowing hearts.

Made by **[@pixel_hubhq](https://instagram.com/pixel_hubhq)**

---

## Prerequisites

- **Node.js 18+** (includes `npm`) — https://nodejs.org
- **Git** — https://git-scm.com (or download the repo ZIP from GitHub)
- **Google Chrome** (or any modern WebGL2 browser)
- **Optional (only for MP4 export):** **Python 3.9+** with `pip`

---

## Step-by-Step: Clone & Run Locally

Open a terminal (VS Code Terminal, PowerShell, Command Prompt, or macOS/Linux Terminal) and run these commands one by one:

### 1. Clone the repository
`--depth 1` downloads only the latest version so cloning is faster.

```bash
git clone --depth 1 https://github.com/theabhinav/pixel_hubhq.git
```

### 2. Move into the `her-garden` folder

```bash
cd pixel_hubhq/creative-code-reels/her-garden
```

> **Windows PowerShell note:** if your folder is inside a repo clone already, just `cd creative-code-reels/her-garden`.

### 3. Install dependencies

```bash
npm install
```

### 4. Start the local dev server

```bash
npm run dev
```

You will see a local URL in the terminal (usually `http://localhost:5173`). Keep this terminal open.

### 5. Open in Chrome

| Link | What you see |
|---|---|
| http://localhost:5173/?reel&code | Reel layout: garden on top, live typing code below |
| http://localhost:5173/?reel | Full-screen reel, no code editor |
| http://localhost:5173/ | Interactive garden: scroll to walk, click a flower |

The reel plays automatically and loops every **20 seconds**.

#### Performance options (query parameters)
Combine them with `&` in the URL if your laptop has integrated graphics or feels slow:

- `&q=medium` — balanced quality (e.g. `http://localhost:5173/?reel&code&q=medium`)
- `&q=low` — lightest mode for older laptops (`http://localhost:5173/?reel&code&q=low`)
- `&fx=0` — disables post-processing (Bloom / Vignette / DoF) for debugging

---

## Build for Production (Optional)

```bash
# Standard build -> outputs to dist/
npm run build

# Preview the production build locally
npm run preview

# Single self-contained HTML file (fonts & assets inlined) -> outputs to dist-single/
npm run build:single
```

---

## Make It Yours ✏️

Edit these files while `npm run dev` is running — Vite hot-reloads changes automatically:

| What to change | File | What to edit |
|---|---|---|
| Words the fireflies write | `src/night/FireflyHearts.jsx` | `text = 'for you'` (try a name!) |
| POV heading at the start | `src/night/Reel.jsx` | `ReelOverlay` (`#r-title`) |
| Scene watermark handle | `src/night/Reel.jsx` | `ReelOverlay` (`#r-wm`, currently `@pixel_hubhq`) |
| Code snippets typed below | `src/night/CodeEditor.jsx` | `SNIPS` array |
| Editor status bar handle | `src/night/CodeEditor.jsx` | `#st` footer span (currently `@pixel_hubhq`) |
| Day / sunset / night timing & colors | `src/night/tod.js` | `todAt(t)`, `DUR`, `NIGHT_TINT` |
| Camera spiral & orbit moves | `src/night/Reel.jsx` | `walkPose`, `ARCS`, `camPose` |
| Flowers (day + night twin images) | `public/night/daynight-atlas.png` | Atlas textures (rects in `src/night/daynight-atlas.json`) |

---

## Export as an MP4 (Optional)

Keep `npm run dev` running in **Terminal 1**, then open **Terminal 2** inside `creative-code-reels/her-garden`:

```bash
pip install playwright imageio-ffmpeg
playwright install chromium
python render.py
```

### What it does
- Opens `http://localhost:5173/?reel&code&render&q=high` at `720×1280` (`1.5×` DPR → **1080×1920**).
- Captures **600 frames** (30 fps × 20 s) into a `frames/` folder.
- Encodes them with FFmpeg into **`her_garden_reel.mp4`** (1080×1920, 30 fps, H.264 `yuv420p`, `+faststart`).

### Export tips
- **Port 5173 already in use?** Pass your Vite port:
  - PowerShell: `$env:PORT="5174"; python render.py`
  - macOS / Linux: `PORT=5174 python render.py`
- **No dedicated GPU / black or stuck render?** In `render.py`, add `'--use-angle=swiftshader', '--enable-unsafe-swiftshader'` to the `chromium.launch(args=[...])` list.
- **Resuming interrupted renders:** `render.py` skips frames already saved in `frames/`. Delete the `frames/` folder when you're done (or before re-rendering after making edits).
- **Sharing on WhatsApp without losing quality:** send the MP4 as a **Document** instead of Media, or use a compressed `< 15 MB` copy (like `her-garden-whatsapp.mp4`).

---

## Troubleshooting

- **`node` / `npm` not recognized:** Install Node.js 18+ from https://nodejs.org, then restart your terminal.
- **Stuttering or very slow in Chrome:** Add `&q=medium` or `&q=low` to the URL (for example `http://localhost:5173/?reel&code&q=low`).
- **Port 5173 is busy:** Vite automatically picks another port (e.g. `5174`) — use the exact URL shown in your terminal.
- **`vite build` / `npm install` shows `esbuild` script notice:** Harmless on most systems; Vite still builds and runs cleanly.
- **Code editor file tabs hidden under the top traffic-light bar in live `npm run dev`:** `src/styles.css` defines a global `.bar { position: absolute; ... }` rule that also matches `#ed .bar` in `src/night/CodeEditor.jsx`. If you want the tab bar visible underneath the dots in live mode, add `position:relative;` to `#ed .bar` in `src/night/CodeEditor.jsx`.

---

## Included Demo Videos

This folder also includes two pre-rendered MP4 copies (`her-garden-demo-reel.mp4` ~84.6 MB and `her-garden-whatsapp.mp4` ~13.9 MB). If you only want the code, you can ignore or delete those MP4s locally after cloning.

---

## Files

- `index.html`, `vite.config.js`, `package.json`, `package-lock.json` — Vite + React setup
- `render.py` — Playwright + FFmpeg MP4 exporter (30 fps, 1080×1920)
- `public/garden/atlas.webp`, `public/night/daynight-atlas.png`, `public/night/night-atlas.png` — flower texture atlases
- `src/App.jsx`, `src/World.jsx`, `src/styles.css` — canvas, scene graph, global styles
- `src/night/`: the reel
  - `Reel.jsx`: camera, timeline and titles
  - `tod.js`: time of day (`uDusk`, `uNight`, `uBloomT`, `DUR`)
  - `DayNightFlowers.jsx`: day flowers and their night twins
  - `RealGrass.jsx`: 200,000-blade tufted grass
  - `FireflyHearts.jsx`: fireflies, glowing hearts and `"for you"`
  - `NightGrade.jsx`: moonlight colour grade
  - `CodeEditor.jsx`: live typing code panel
- `src/world/`, `src/garden/`, `src/creatures/`, `src/flowers/`: terrain, sky, vegetation, photo flowers, butterflies, rabbits
