# Handoff notes

Read this first when you continue this project in a new session.

## What this is
A local web app for tracking RDR2 story-mode Trapper items and Pearson camp upgrades. Open `index.html` in a browser. There's no build step and no server. It works offline: Leaflet 1.9.4 and the Inter font are kept in `vendor/`. Some embedded browser previews can't run it from a file: serve the folder with `python3 -m http.server 8765 --bind 127.0.0.1 --directory <project>` and open http://127.0.0.1:8765/.

- `data.js`: hand-kept data.
  - `ITEMS`: recipes.
  - `SPOTS`: named map places, in pixel coordinates on a 2000×1883 grid with the origin at the top-left.
  - `ANIMALS`: older IGN habitats by spot name. The UI no longer uses them; see `research/guide-comparison.md`.
  - `LEGENDARY`: hunt start points.
  - `NAMES`: display names.

  Recipe key syntax: `"2 Boar"` means 2 perfect pelts. `"L:Bear"` is a legendary pelt, `"F:Hawk"` a feather, `"C:Ram"` a carcass and `"A:Moose"` an antler.
- `habitats.js`: generated. Habitat points and a type (Mammal/Bird/Reptile/Amphibian/Crustacean) for 74 animals, read from the official Piggyback strategy guide's habitat maps (`guide_RDR2.pdf`, git-ignored and copyrighted). See `tools/README.md`.
- `tiles/`: generated from `map.jpg` (10000×9417) by `tools/tiles.swift`, as 256 px tiles at zoom -2..2. The app loads tiles; it no longer loads `map.jpg` itself.
- `app.js`: state, Leaflet map (CRS.Simple, `ll([x,y]) = [-y, x]`), the Wildlife and Journal tabs (internally still `animals` and `tracker`).
- `styles.css`: shadcn-style tokens in a palette sampled from the map. Light by default, even when the system is in dark mode (the user prefers it). The small moon/sun button at the map's bottom right switches to the dark palette (`:root[data-theme="dark"]`); the choice is saved as `ui.theme`, and a small script in `index.html`'s head applies it before the page draws.
- `research/`: data checks (`triage.md` from web sources, `guide-comparison.md` from the guide).

## UI (as of 2026-12-20)
- **Wildlife tab:** Legendary/Regular switch, search, type filter icons, then an alphabetical list. A regular animal shows its guide habitat on the map: hover to preview, click to pin. A legendary animal flies to its start pin.
- **Journal tab:** Trapper/Pearson switch, search, Hide crafted. Each set has a bow button (in a bordered square) left of its title that marks the whole set as hunting, a checkbox per item for crafted, and a Mark Set Complete button under the set. Item states: 0 none, 1 hunting, 2 crafted (localStorage key `rdr2-pelt-tracker`).
- **Best Areas to Hunt** (top of the Journal, once anything is hunted): every hunted set and item adds up. Each hunted animal's guide habitat becomes a blurred presence field, scaled to that animal's own densest place, used only for scoring. Named `SPOTS` are ranked by the sum of those scores; bold names in the list are the animals that are densest there. On the map, each scoring spot is a fixed-size circle colored on a heat scale: a softer yellow at the bottom, then yellow, orange, red, and a deep saturated dark red for the most of your animals. Opacity rises from about 50% to 75% with heat. Nearby circles melt together like wax: each circle adds a smooth bump to a field, and the shape is where the field passes a lone circle's edge value. It is drawn once per change, as a small color canvas clipped by the shape's vector outline (marching squares), so it stays crisp and costs nothing while panning. The hunting areas also show faintly under the Wildlife tab, so a single animal's habitat can be compared against them. The top 6 get numbered markers. Hunted legendary animals show as pins.
- **Hunt All Sets / Clear Hunting** buttons (mainly for testing): hunt every uncrafted item in the current source, or clear every hunting mark.
- The map area's background is `--map-bg` (#e0ccad), the cream at the map image's edges. The image's edges fade into it, baked into the tiles by `tools/tiles.swift`, so the map seems to go on forever. Change the fade there and regenerate the tiles; don't draw it at runtime.
- **Habitats** draw like a felt highlighter: the guide's dots merge into one translucent shape with a darker rim (a wide bump per dot smooths the guide's 6-unit grid and a narrow one keeps lone dots round; the two are added like metaballs, so joins are smooth necks; the result is blurred, small holes are filled, and the outline is corner-cut). Two detail levels, swapped on zoom: `far` (zoom < 0.25) uses a much wider bump for big simple blobs, `near` follows the guide closely. Shapes and the ranking's density maps are built while the browser is idle and cached per animal; the ranking itself is cached until a mark changes.
- **Hunting areas** are drawn into Leaflet's canvas (`AreaShape`): clip to the merged outline, paint the color canvas through it, ink the rim. They repaint only when a move ends.
- **Area tooltips:** one shared tooltip, for the area whose center is nearest the cursor. It opens toward the roomiest side and is at most 35% of the map wide.
- **Zoom:** the wheel and trackpad pinch use a custom smooth zoom (one continuous glide anchored at the cursor, via Leaflet's private `_move` pinch path, so check it when upgrading Leaflet). Tiles load when the glide settles.
- **Map scale:** a custom CRS draws 1 app unit as 1.25 px at zoom 0, so zoom 2 shows `map.jpg` (10000 px) at full resolution. `SCALE` in `tools/tiles.swift` must match. Zoom runs from -2.25 to 2.5.
- **Retina:** on screens with devicePixelRatio ≥ 1.5, each 256 px tile is shown in 128 CSS px (`zoomOffset: 1`), so the map is drawn at the screen's real resolution. The two smallest tile levels are lightly blurred so they don't look busy.
- **Tiles** are generated in sRGB so their padding matches `--map-bg` exactly. Bump `TILES_V` in `app.js` whenever the tiles are regenerated, so browsers don't keep cached copies.
- **Speed:** avoid per-frame effects on the map. A giant SVG fade, an SVG blur filter and `mix-blend-mode` on panes all made panning and zooming choppy, and were removed.
- Leaflet's tile CSS uses `mix-blend-mode: plus-lighter`, which draws light seams when tiles overlap. `styles.css` overrides it.

- **Accessibility (audited 2026-12-21, WCAG 2.1 AA):** all text passes contrast in both themes. Controls and icons are kept at 3:1 or more: checkbox borders, the dark-mode focus ring (`--ring` #e5786e), and set-hunted item bows (35% red with a deep red icon in light mode and a cream icon in dark mode, because white fails in light mode). Map pins get an `aria-label` via `named()`; the progress line is `aria-live`; arrow keys switch tabs. The user chose not to skip the legendary fly-to animation under reduced motion. Re-measure contrast after any color change.

- **Best Areas selection (2026-12-21):** a click picks one area and centers it; shift-click (list or map) adds or removes areas, and the map fits all picked circles. Saved as `ui.areas`. In the Wildlife tab (Regular), an "In Selected Areas" list of the hunted animals found there sits above All Animals.
- **Sources:** Trapper and Pearson are independent toggles saved as `ui.srcs`; none picked shows both, and both buttons then look lightly selected (`.seg.all`). With both showing, small Trapper/Pearson headings separate the sets.
- **Favicon:** `favicon.svg`, the bow on the accent red.

## Decisions the user made (keep these)
- **Design:** shadcn/ui-style, minimal and clean, in the RDR2 sepia palette. Headers, tabs, buttons, legend entries and part names (Pelt, Feather, Carcass, Antler) use Title Case. The selected tab or switch option is bold; the others are regular weight.
- **Map:** the user's own map image, served as tiles for speed (like IGN's map), with faded edges.
- **Saving:** automatic `localStorage`, no Save button, no import/export. Losing progress is acceptable.
- **Naming:** "Hunting" (bow icon), never "flag". Tabs are "Wildlife" and "Journal".
- **Best areas** live in the Journal and follow the hunting marks, not in the Wildlife tab. Needed-part counts are still deferred to a future Planner module.
- **Scope:** legendary animals are in scope. Guarma is out (story-only).
- **Data:** never invent recipe or habitat data. The official guide is the top source.
- **Working style:** the user prefers correcting a working build over long planning. They are also using this project to learn how coding agents work.

## Known gaps / next candidates
- A Planner module with needed-part counts, building on Best Areas.
- `SPOTS` were placed by eye, and the guide shows some are a little off. Alt+click on the map copies coordinates for fixing them.
- Legendary start points still come from IGN. The guide's legendary page (PDF page 81) hasn't been checked yet.
- Recipes haven't been checked against the guide's Trapper and Pearson lists (PDF pages 72, 156 and 164).
- Bear Batwing Chaps: IGN says it needs a deer pelt, which may be a typo.
