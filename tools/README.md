# Tools

These scripts aren't part of the app. They rebuild its generated files.

## Vector map

`map/` turns `map.jpg` into `map-data.js`. See `map/README.md`.

## Recipe check

`node tools/data/compare-recipes.js` compares every recipe and trapper price in `data.js` with `data/guide-recipes.txt`, a transcript of the guide's lists.

## Old map tiles

`tiles.swift` cut `map.jpg` into the images in `tiles/`. The app no longer uses them.

## Habitats from the strategy guide

`guide/` holds the pipeline that built `habitats.js` from `guide_RDR2.pdf` (git-ignored). It was written for a one-off run, and the scripts keep their intermediate files in a working folder (`WORK`, default `/tmp/pelt-guide-work`), so treat them as a record of the method:

1. `pdfimages -j` extracts the page images, and `ocr.swift` reads their text with macOS Vision.
2. `frames.swift` finds the borders of the small habitat maps on pages 74–80.
3. `register.swift` aligns each small map to a reduced copy of `map.jpg` by matching water outlines.
4. `extract.swift` converts the red habitat marks to app coordinates; `run_all.sh` runs steps 3–4 for all 76 maps.
5. `compare2.py` compared the result with an older `ANIMALS` list that has since been removed from `data.js` (see `research/guide-comparison.md`).
