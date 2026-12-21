# Vector map

These scripts turn `map.jpg` into `map-data.js`: roads, rails, borders, shorelines, buildings, water and lettering as shapes, with no mountain shading.
They were written for a one-off run, so treat them as a record of the method. They need Python with numpy, scipy, opencv, scikit-image and shapely.

Every script reads and writes its working files in the current folder. Make an empty folder, copy these files into it, then run:

    python 1-load.py <path to map.jpg>     # map.npy
    python 2-ink.py                        # finds every piece of ink
    python 3-measure.py                    # measures stroke widths
    python 4-letters.py                    # builds one clean copy of each letter, per lettering style
    python 5-typeset.py                    # sets all the names again with the clean letters
    python 6-clean.py                      # removes the printed lettering and mends the roads under it
    python 7-trace.py ink                  # these two can run at the same time
    python 7-trace.py water
    python 8-pack.py map-data.js           # cuts the shapes into tiles and packs them

- `labels.py` lists every name on the map with its place, style and kind. Fix a name or its position there.
- `wx.pkl` holds a few water-style letters that were too damaged to pick up automatically.

## File format

`window.MAP_DATA` is base64 of gzip. Unpacked: a 32-bit header length, a JSON header, then number streams (zigzag LEB128).
Each layer (`water`, `fine`, `bold`, `region`, `state`, `labels`) has four streams: outlines per tile, points per outline, x steps and y steps.
There are 16 x 16 tiles of 125 map units. One step is 0.025 units. `names` in the header doubles as the list of places that Best Areas are named after.
