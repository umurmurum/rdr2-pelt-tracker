#!/bin/sh
# Redraws the map from the cleaned scan. Run it in the working folder, after steps 1 to 7 in ../README.md:
#   MAP_FONTS=<folder with the fonts> sh run.sh <where to write map-data.js>
set -e
swiftc -O glyphs.swift -o glyphs
for s in b1 w0 w01 w2 w3 r1 r2 r3 r4 h1 r5 r6 w4 r6 names; do echo "== $s"; python3 $s.py; done
python3 pack.py "${1:-map-data.js}"
