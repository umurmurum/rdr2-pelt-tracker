#!/bin/zsh
# Working folder for the guide pipeline's intermediate files (set WORK to change it).
S="${WORK:-/tmp/pelt-guide-work}"
cd $S/tools
out=$S/habitats.jsonl; : > $out
frames=()
for p in 075 076 077 078 079 080; do for fy in 152 442 732; do for fx in 140 550 1108 1518; do frames+=("p-$p $fx $fy $((fx+389)) $((fy+252)) 3.64,-9,142"); done; done; done
for fy in 522 984; do for fx in 1108 1518; do frames+=("p-074 $fx $fy $((fx+388)) $((fy+259)) 3.65,-8,$((fy==522 ? 119 : 135))"); done; done
for f in $frames; do
  set -- ${=f}
  r=$(INIT=$6 ./register $S/view/map_small.jpg $S/pages/$1.jpg $2 $3 $4 $5)
  sx=$(echo $r | sed -E 's/.*sx=([0-9.]+).*/\1/'); sy=$(echo $r | sed -E 's/.*sy=([0-9.]+).*/\1/')
  tx=$(echo $r | sed -E 's/.*tx=(-?[0-9.]+).*/\1/'); ty=$(echo $r | sed -E 's/.*ty=(-?[0-9.]+).*/\1/')
  sc=$(echo $r | sed -E 's/score=([0-9.-]+).*/\1/')
  ./extract $S/pages/$1.jpg $2 $3 $4 $5 $sx $sy $tx $ty | sed "s/^{/{\"score\":$sc,/" >> $out
done
echo "done $(wc -l < $out) frames"
