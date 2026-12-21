# Handoff notes

Read this first when you continue this project in a new session.

## What this is
A web app for tracking RDR2 story-mode Trapper items and Pearson camp upgrades. Open `index.html` in a browser, or host the folder as it is. There's no build step and no library. It works offline and from a file, so keep it that way: classic scripts, no `fetch`, no modules.

- `data.js`: hand-kept data.
  - `ITEMS`: `[source, set, name, recipe, { price, note }]`. Recipe syntax: `"2 Boar"` means 2 pelts. `"L:Bear"` is a legendary pelt, `"F:Hawk"` a feather, `"C:Ram"` a carcass and `"A:Moose"` an antler.
  - `LEGENDARY`: hunt start points from the guide. `TRAPPERS`: the trapper's stalls. `NAMES`: display names.
  - `RENAMED`: old item ids mapped to new ones. An item's id comes from its name, so add an entry here when you rename one, or saved progress for it is lost.
- `habitats.js`: generated. Type and habitat points for 74 animals from the official guide's maps, packed as text (the format is explained in the file; `points()` in `app.js` reads it).
- `map-data.js`: generated from `map.jpg` by `tools/map/`. Roads, rails and borders as centre lines, water and buildings as shapes, names as letters from real fonts.
- `map.js`: the map engine (WebGL2, no library). Camera, input, drawing, pins. It knows nothing about pelts.
- `app.js`: state, lists, Best Areas, and what to show on the map.
- `styles.css`: shadcn-style tokens in a palette sampled from the map.
- `sw.js`, `manifest.webmanifest`, `icons/`: offline copy and "add to home screen" when hosted. Bump `VERSION` in `sw.js` when files are added or removed. On localhost the newest file always wins; hosted, an update shows on the second visit.
- `research/`, `tools/`: data checks and the scripts behind the generated files. `node tools/data/compare-recipes.js` checks recipes and trapper prices against the guide.

Coordinates everywhere are map units: 2000 x 1883, origin top-left. One unit is 5 pixels of `map.jpg`.

## How the map works
- **Lines are strokes, not outlines.** Each road, rail or border is a centre line that becomes a ribbon, and the shader gives it width, round ends, dashes, railway dots and a slightly worn edge. The `STROKES` table sets all of that per kind, plus the thinnest it may get and the zoom where it fades in. The wear only shows on lines more than a few pixels wide, and never on the names.
- **Water and buildings** are filled shapes with a stroke around them. The water is cut into tiles, and only the visible ones are drawn.
- **Names** keep their size on screen. The most important claim space first; the rest fade in when there's room (`layoutLabels`). Each name also has a small offset for every zoom step, worked out by `tools/map/redraw/spots.py`, so it slides clear of rivers and roads instead of covering them. State, region and lake names are single letters that lie on the map and scale with it.
- **Lakes and the coast** have engraved lines that follow the shore, from a distance map worked out once after loading.
- **Habitats:** the guide's dots are blurred into a smooth field; the shader draws its outline, so the edge is crisp at any zoom, and one animal melts into the next.
- **It only draws when something changes.** Keep it that way: no idle animation. If a device can't hold about 25 frames a second, it lowers the drawing resolution for the rest of the visit.
- Without WebGL2 a plain canvas version takes over. Try it with `?canvas`.

## UI (as of 2026-12-21)
- **Layout:** full-page map with a floating panel. Up to 900 px wide, the panel is a sheet you drag between three heights.
- **Wildlife tab:** search, Regular/Legendary, type filter icons, list. Hover previews a habitat, a click pins it, and the open row lists the crafts that use the animal, each with its bow. Legendary animals fly to their start pin.
- **Tap the map** anywhere to see which animals live there. In the Journal, a tap on an area selects it instead. Alt+click copies coordinates.
- **Journal tab:** search, Trapper/Pearson toggles (`ui.srcs`; none picked shows both), Hunt All Sets, Clear Hunting, Hide Crafted, Best Areas, then the sets. Recipe parts are buttons that show the animal on the map. Changes to many items offer Undo.
- **Best Areas:** each hunted animal's habitat becomes a density field scaled to its own densest spot. The areas are the peaks of the sum, kept apart from each other, and every hunted animal gets at least one. Names come from the nearest place printed on the map. Bold animals are dense there. The top 6 show; the rest are behind a button. Shift-click selects several (`ui.areas`).
- **Keys:** `/` search, Esc clears, arrows, `+`, `-` and `0` on the map, arrow keys between tabs.
- **Saved** in localStorage under `rdr2-pelt-tracker`: `s` (1 hunting, 2 crafted) and `ui`. Tabs are still called `animals` and `tracker` inside.
- **Accessibility:** WCAG 2.1 AA. Text contrast was measured in both themes; touch targets are at least 38 px. In dark mode, use `--ring` for red text (`--accent` is too dark for small text). The legendary fly-to stays under reduced motion: the user chose that.

## Decisions the user made (keep these)
- **Design:** shadcn/ui-style, minimal and clean, in the RDR2 sepia palette. Headers, tabs, buttons, legend entries and part names (Pelt, Feather, Carcass, Antler) use Title Case. The selected tab or switch option is bold; the others are regular weight.
- **Map:** a flat vector redraw of the user's own map image that stays sharp when zoomed in. It must look drawn, not traced: smooth curves, clear roads, rivers, lakes and towns, real type with no worn effect on it, and only a hint of rough ink on the strokes. No mountain shading: the user doesn't need it.
- **Saving:** automatic `localStorage`, no Save button, no import/export. Losing progress is acceptable.
- **Naming:** "Hunting" (bow icon), never "flag". Tabs are "Wildlife" and "Journal".
- **Best areas** live in the Journal and follow the hunting marks, not in the Wildlife tab. Needed-part counts are still deferred to a future Planner module.
- **Scope:** legendary animals are in scope. Guarma is out (story-only).
- **Data:** never invent recipe or habitat data. The official guide is the top source.
- **Working style:** the user prefers correcting a working build over long planning. They are also using this project to learn how coding agents work.

## Known gaps / next candidates
- A Planner module with needed-part counts, building on Best Areas.
- `tiles/`, `vendor/leaflet/` and `tools/tiles.swift` belong to the old map and nothing uses them any more.
- For Saint Denis the guide marks the city, not the exact trapper stall.
- Lean-to Cow Hide Ground Cover isn't in the guide's list. It stays because rdr2.org confirms it.
- Guide pages: PDF page N holds book pages 2N-2 and 2N-1. Pearson is PDF 73, legendary animals 82, the shop map 163 and the trapper list 165.
