# Monsoon Window — "she misses the rain… so I coded her a window that never dries"

A 20-second creative-coding vertical reel built entirely in pure **WebGL2 / GLSL ES 3.00** (zero npm dependencies, zero external images, instant load).

- Dusk-to-midnight stormy monsoon sky with drifting volumetric clouds and double sheet-lightning flashes.
- Stick-slip raindrop physics with real optical refraction, trail clearing through condensation fog, and warm/cool meniscus highlights.
- Layered rainy city skyline, lit apartment windows, f/1.4 circular streetlamp bokeh, and wet reflections.
- Cozy wooden window frame, twinkling warm fairy lights, silhouetted steaming chai cup on the sill, and a finger-drawn `"for you"` + heart wipe written into the fogged glass.
- Live typing code editor synced with every visual act (`@pixel_hubhq`).

## Run locally
No `npm install` needed — just serve the folder:
```bash
python -m http.server 8765 --bind 127.0.0.1
```
Open:
- Reel + Code editor: `http://127.0.0.1:8765/?code`
- Fullscreen (no editor): `http://127.0.0.1:8765/?nocode`

## Customize
- **Ending script text:** `src/main.js` → `buildWriteTexture('for you')`
- **POV title & watermark:** `index.html` → `#r-title` and `@pixel_hubhq`
- **Code snippets & timing:** `src/editor.js` → `SNIPS`
- **Lightning timing, rain density, sky palette:** `src/main.js` & `src/shader.js`
