# Vector map

These scripts turn `map.jpg` into `map-data.js`: roads, rails, borders, water, buildings and names, with no mountain shading.
They were written for a one-off run, so treat them as a record of the method. They need Python with numpy, scipy, opencv, scikit-image and shapely, plus Swift on a Mac for the lettering.

There are two stages. The first finds the ink in the scan and removes the printed lettering. The second, in `redraw/`, draws the map again from that. Nothing in the finished map is a traced outline: roads, rails and borders are smooth centre lines with a width, buildings are straight-sided footprints, water is a smooth shape, and names are set in real fonts.

Every script reads and writes its working files in the current folder. Make an empty folder, copy these files and the ones in `redraw/` into it, then run:

    python 1-load.py <path to map.jpg>     # map.npy
    python 2-ink.py                        # finds every piece of ink
    python 3-measure.py                    # measures stroke widths
    python 4-letters.py                    # builds one clean copy of each letter, per lettering style
    python 5-typeset.py                    # finds where the printed lettering sits
    python 6-clean.py                      # removes it and mends the roads under it
    python 7-trace.py water                # a first water mask
    MAP_FONTS=<font folder> sh run.sh map-data.js

`8-pack.py` packed the old traced version and is no longer used.

## The redraw stage

| Script | What it does |
| --- | --- |
| `b1` | ink, its centre lines and its thickness |
| `w0`, `w01`, `w2`, `w3` | rivers, lakes and coast |
| `r1` to `r4`, `routes` | roads, trails, rails and borders as centre lines; `routes` holds the railway and border routes |
| `h1` | building footprints |
| `city`, `r5` | Saint Denis, drawn by hand |
| `towns`, `r6` | the other towns, drawn by hand; joins road ends, smooths joints, redraws the crowded blocks |
| `trails` | called by `r6`: finds every printed dash, links them by direction, joins the ends to trails and roads, removes doubled lines |
| `w4` | water that the ink missed, found by colour (Lake Isabella, ponds, swamp channels) |
| `labels`, `names`, `glyphs.swift` | every name with its place and kind, set in real fonts with their own kerning |
| `spots` | called by `pack`: for 15 zoom steps, the nearest place where each name is clear of rivers, roads and buildings |
| `pack` | simplifies, rounds and packs everything |

To fix something by hand: names are in `labels.py`, town streets and buildings in `towns.py`, Saint Denis in `city.py`, crowded blocks in the `TIDY` list in `r6.py`.

To check the result: `sbs.py` puts the scan and the redraw side by side, and `wmiss.py` lists water in the scan that isn't drawn.

## Fonts

`names.py` needs these four files in the `MAP_FONTS` folder. All have open licences. Only the outlines of the letters used end up in the app, not the fonts.

- `DejaVuSerif-Bold.ttf`: states and regions
- `WorkSans-VariableFont_wght.ttf`: towns and places
- `LeagueGothic-Regular.otf`: hills, passes and other land features, slanted 11 degrees
- `LinLibertine_RBI_G.ttf` (Linux Libertine Bold Italic): water

## File format

`window.MAP_DATA` is base64 of gzip. Unpacked: a 32-bit header length, a JSON header, then number streams (zigzag LEB128).

- `layers`: `[name, bytes, bytes, bytes]` for each layer, in stream order: points per line, x steps, y steps. One step is 1/80 of a map unit.
- `glyphs`: letter shapes as SVG paths, 1000 units to the em.
- `names`: `[text, kind, x, y, width, height, letters]`, with five numbers per letter: glyph, x, y, angle and size. Best Areas are named after this list.
