# Tools

These scripts aren't part of the app. They rebuild its generated files.

## Map tiles

`tiles.swift` cuts `map.jpg` into the 256-pixel tiles in `tiles/`, at zoom levels -2 to 2. App coordinates are 2000 × 1883; at zoom z the map is 2000 × 2^z pixels wide. Rerun it after replacing `map.jpg`:

    swiftc -O tools/tiles.swift -o /tmp/tiles && rm -rf tiles && /tmp/tiles map.jpg tiles

## Habitats from the strategy guide

`guide/` holds the pipeline that built `habitats.js` from `guide_RDR2.pdf` (git-ignored). It was written for a one-off run, and the scripts keep their intermediate files in a working folder (`WORK`, default `/tmp/pelt-guide-work`), so treat them as a record of the method:

1. `pdfimages -j` extracts the page images, and `ocr.swift` reads their text with macOS Vision.
2. `frames.swift` finds the borders of the small habitat maps on pages 74–80.
3. `register.swift` aligns each small map to a reduced copy of `map.jpg` by matching water outlines.
4. `extract.swift` converts the red habitat marks to app coordinates; `run_all.sh` runs steps 3–4 for all 76 maps.
5. `compare2.py` compares the result with `ANIMALS` in `data.js` (see `research/guide-comparison.md`).
