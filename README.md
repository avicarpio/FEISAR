# FEISAR

An unofficial, non-commercial **Wipeout fan site** that imagines FEISAR — Federal European Industrial
Science and Research — as a real European agency selling its anti-gravity racing craft.

- **Interface:** no page scroll. Nine full-screen scenes, navigated with the wheel, swipes, arrow keys,
  number keys, the side rail, the menu or the command palette (`/` or Ctrl+K), with a warp transition.
- **Order:** launch, federation, fleet, spec sheet, anatomy, pilots, research, acquire, credits. Scene numbers
  come from this order; the HTML holds none. Addresses of scenes that no longer exist (`MOVED` in `js/main.js`)
  lead to the one that took their place.
- **Launch (Three.js):** hold, tap the pad, scroll, swipe or press an arrow: the FX350 runs down its painted deck and out
  through a gate of twelve stars. The stars then land on the twelve cities of the next scene.
- **Federation:** a map of the twelve headquarters. Each city shows the part it builds and opens it in the anatomy.
- **Fleet and spec sheet:** every FEISAR craft from AGRC 2048 to FX350 Fury, with in-game stats. The five craft that only
  exist as small pictures are printed as halftone dots. The FX350 has a three-view drawing.
- **Anatomy (Three.js):** the craft takes itself apart, switches its field on and leaves its stands. Every part can be opened.
- **Pilots, research, order:** six pilots in the colours of their craft, eleven years of investment as a staircase the craft
  climbs, and an order form that is a simulation and sends nothing.
- **Without 3D or motion:** still pictures take the place of the 3D, and `prefers-reduced-motion` gets no launch and no tours.

## Run

Serve the folder with any static server, for example:

```bash
python3 tools/serve.py 8097
```

Then open http://localhost:8097. No build is needed to work on it.

`npm run build` (`tools/build.mjs`) writes `dist/`, which Cloudflare Pages publishes on every push to `main`. The code of
each version goes into a folder named after its contents (`v/<hash>/`), so a page never loads code of another version, and
the first script in `index.html` loads the page again if a file is still missing while a version is being published.

## Files

- `index.html`: every scene, in order.
- `css/style.css`: the interface. `--page-x` (side margin), `--head` (header band) and `--dock` (bottom band) place
  every scene. `css/anatomy.css` belongs to the anatomy scene.
- `js/main.js`: navigation, content and controls. `js/world.js`: the launch scene. `js/anatomy/`: the anatomy scene.
  `js/data.js`: craft, pilots, cities, years.
- `assets/parts/`: the part each city builds, rendered from the anatomy models. `assets/hero-still*.webp`: the launch scene
  for machines without WebGL.
- `tools/archive_prints.py`: writes `assets/ships/*-dots.webp` from the small pictures beside them.
  `tools/phone_model.py`: writes `assets/models/feisar_fx350-phone.glb`, the same craft with smaller textures. Run both again
  when their sources change.
- `_headers`: response headers for Cloudflare Pages. `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and
  `og.jpg` (link preview, 1200 x 630).

## Logo

`assets/brand/feisar-logo.svg` is the FEISAR emblem and wordmark redrawn from the Wipeout 3 logo
(fan use; FEISAR belongs to its owners).

## Type

Michroma and Saira are served from `assets/fonts` (`css/fonts.css`), JetBrains Mono from Google Fonts. Michroma's euro sign reads as a zero, so `assets/brand/euro.woff2` holds that one
glyph from Saira (SIL OFL, licence in `tools/fonts/OFL-Saira.txt`) and stands first in the display font stack.

## 3D model

The craft is based on **"WipeOut - Feisar" by [Nobby76](https://sketchfab.com/nobbyt76)**
([Sketchfab](https://sketchfab.com/3d-models/wipeout-feisar-74e42e2192384cccbada8486b1f0703b)),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes for this site: display
pedestal and boost effect removed, rescaled and reoriented, body split into assemblies for the exploded view,
livery repainted as 4K vector artwork (`tools/livery_decals.py`, rasterised by `tools/feisar_livery.py`
with headless Chrome; fonts in `tools/fonts`, SIL OFL), machinery block upscaled with Real-ESRGAN, new
panel/rivet normal map and satin roughness.

Rebuilding `assets/models/feisar_fx350.glb` from the Sketchfab download:

```bash
tools/blender-bwrap.sh -b --python tools/dump_uv.py -- assets/models/feisar_fx350.glb /tmp/uv.json
python3 tools/feisar_textures.py <unzipped download> /tmp/uv.json <realesrgan-ncnn-vulkan dir> /tmp/hitex
tools/blender-bwrap.sh -b --python tools/prepare_feisar.py -- <unzipped download>/scene.gltf /tmp/hitex
npx @gltf-transform/cli webp assets/models/feisar_fx350.glb assets/models/feisar_fx350.glb --quality 90   # 5.3 MB -> 1.9 MB
```

`tools/build_feisar.py` (classic-style) and `tools/build_feisar_hd.py` (HD FX350) are earlier procedural
models built from code. `tools/viewer.html?v=az,el,dist;...` renders the GLB from several angles.

`tools/phone_model.py` makes the phone version from the finished model.

## Disclaimer

This is a non-commercial fan site with no connection to the owners of Wipeout. It is not affiliated with or endorsed
by Sony Interactive Entertainment or any owner of the Wipeout franchise. FEISAR, ship names and ship imagery belong to their
respective owners. Ship images and lore come from [Wipeout Central](https://wipeout.fandom.com/wiki/FEISAR).
The Speed, Agility, Fighter, Prototype and Fury pictures were cut out of their original backdrops, and the older craft
were turned into halftone prints, for this site.
