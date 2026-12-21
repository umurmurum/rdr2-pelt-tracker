# Handoff notes for Claude

Read this first when you continue this project in a new session (for example on a Mac).

## What this is
This is a local web app for tracking RDR2 story-mode Trapper items and Pearson camp upgrades. Open `index.html` in a browser. There's no build step and no server. It needs internet for Leaflet (cdnjs) and Inter (Google Fonts).

- `data.js`: all the data:
  - `ITEMS`: recipes;
  - `SPOTS`: map pixel coordinates on map.jpg (2000x1883, origin top-left);
  - `ANIMALS`: habitats;
  - `LEGENDARY`: hunt start points;
  - `NAMES`: display names.

  Recipe key syntax: `"2 Boar"` means 2 perfect pelts. `"L:Bear"` is a legendary pelt, `"F:Hawk"` a feather, `"C:Ram"` a carcass and `"A:Moose"` an antler.
- `app.js`: state, ranking, Leaflet map (CRS.Simple), Hunt and Items views.
- `styles.css`: shadcn-style tokens in a palette sampled from the map (parchment, ink, water grey, menu red). Follows the system's light or dark mode.
- `PRODUCT.md`: product facts, users, and decisions.

## Decisions the user made (keep these)
- **Design:** shadcn/ui-style. Minimal, clinical and clean, with the RDR2 sepia palette taken from the map.
- **Map:** the user's own map image, not a schematic.
- **Saving:** automatic `localStorage` on every click (key `rdr2-pelt-tracker`). No Save button and no import/export (an optional copy/paste progress button was offered but not requested). Losing progress is acceptable.
- **Item states:** none, flagged "to be hunted", or crafted. The Hunt tab ranks regions by how many still-needed parts each one supplies, for flagged items or for everything left.
- **Scope:** legendary animals are in scope. Guarma is out (story-only).
- **Data sources:** IGN guides (WebFetch is blocked on ign.com, so use a browser tool). Don't invent recipe or habitat data. Mark gaps as unverified.
- **Working style:** the user prefers correcting a working build over long planning.

## Known gaps / next candidates
- The map spot coordinates were placed by eye. Alt+click on the map copies coordinates for fixing them.
- **No IGN habitat data:** skunk, rat, opossum, grizzly bear, and all birds. These show "location unverified".
- **Single-area habitats:** IGN gives only one area for fox, moose, sheep, pronghorn, buck and others.
- **Possible IGN typo:** "Bear Batwing Chaps" requires a deer pelt according to IGN.
- **Coats and gloves:** IGN has no standalone Trapper coat or glove tables. They only appear in the outfit sets.
- **The user's spreadsheet disagrees with IGN:** for example, the sheet has 7 deer hides for Pearson. This hasn't been reconciled yet.
- **Full history:** the previous Windows session's transcript was exported as a zip. The user may bring it along.
