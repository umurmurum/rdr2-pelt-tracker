# Animal habitat triage — 2026-12-20

First-pass check of `ANIMALS` in `data.js` against an outside source. This only flags disagreements. It doesn't decide which side is right.

**Run:** data-triage instructions on Sonnet, 1 search, 8 page fetches.

**Main limit:** only one source was usable, and most of its places are vague (for example "the 'O' in Ambarino" or "south of Valentine"). GamesRadar returned nothing usable. Read most `PARTIAL` rows as vagueness, not real conflict. The most reliable flags are the `DISAGREES` rows and the missing grizzly.

## Sources

- **rdr2.org "All Animal Locations Guide"**, pages 1–7: https://www.rdr2.org/guides/all-animal-locations-guide/. One entry per species. Places are mostly vague and only sometimes named.
- GamesRadar animal guide: the fetch returned only the page title, so nothing was used.

## Results

| Animal | Status | Current areas | Source areas | Notes |
|---|---|---|---|---|
| Alligator | AGREES | Bayou Nwa, Braithwaite coast | Bayou Nwa; (no spot) Saint Denis swamps | |
| Armadillo | AGREES | Armadillo | Armadillo | |
| Badger | PARTIAL | Upper Montana River, Tall Trees, Scarlett Meadows, Grizzlies East | Scarlett Meadows (Rhodes area), Bolger Glade, Lemoyne | Source has nothing north or west |
| Beaver | PARTIAL | Owanjila, Lake Isabella, Upper Montana River | (no spot) west of "A" in Ambarino; (no spot) New Hanover between "E" and "R" | Vague |
| Bison | AGREES | Twin Stacks Pass, Heartland Overflow, Great Plains, Flatneck Station | (no spot) south of Valentine, Great Plains | |
| Black Bear | AGREES | Big Valley, Black Bone Forest | (no spot) north of Strawberry, (no spot) "O" in Ambarino | |
| Bear (Grizzly) | NEW DATA | none | Grizzlies East; (no spot) northwest of Wallace Station | Key "Bear" missing from `ANIMALS` |
| Boar | PARTIAL | Bluewater Marsh, Kamassa River, Scarlett Meadows | (no spot) Lemoyne, (no spot) West Elizabeth | Regions only |
| Buck | PARTIAL | Ringneck Creek | (no spot) Lemoyne plains, (no spot) Van Horn–Annesburg road, (no spot) north New Hanover | Regions only |
| Bull | DISAGREES | Carmody Dell | Lagras (east of), (no spot) Hanging Dog Ranch, (no spot) north of Saint Denis | |
| Peccary | AGREES | Benedict Point | (no spot) south of "New" in New Austin | Region only |
| Cougar | PARTIAL | Benedict Point, Black Bone Forest, Little Creek River, Tall Trees, South of Blackwater, Cholla Springs | South of Blackwater, (no spot) south of Tumbleweed, (no spot) northwest of "A" in New Austin | |
| Cow | NOT COVERED | Carmody Dell | none | "Ranches" only |
| Coyote | PARTIAL | Eris Field, Armadillo | (no spot) Lemoyne, (no spot) eastern New Hanover | |
| Deer | PARTIAL | Dewberry Creek, Scarlett Meadows, Roanoke Ridge | (no spot) Lemoyne, New Hanover, Ambarino, around Valentine | Regions only |
| Elk | PARTIAL | Cattail Pond, Big Valley, Little Creek River, Dakota River, Cumberland Forest, Annesburg | Annesburg (north of), (no spot) Ambarino, (no spot) NE New Hanover | |
| Fox | PARTIAL | Owanjila | Dewberry Creek, (no spot) Lemoyne, (no spot) west of Wallace Station, (no spot) western West Elizabeth | |
| Gila Monster | PARTIAL | Lake Don Julio | (no spot) east of Armadillo | |
| Goat | DISAGREES | Downes Ranch | (no spot) Larned Sod, (no spot) west of Van Horn, (no spot) ranches | |
| Iguana | AGREES | Plainview, Flat Iron Lake islands | Flat Iron Lake islands, (no spot) New Austin deserts | |
| Moose | PARTIAL | Owanjila | (no spot) forests in West Elizabeth, New Hanover, Ambarino; (no spot) NE corner; (no spot) west of Blackwater | Regions only |
| Muskrat | DISAGREES | Bluewater Marsh | Dewberry Creek, Flat Iron Lake islands, Annesburg (east of), (no spot) Saint Denis–Van Horn road, (no spot) southern New Austin | |
| Ox | PARTIAL | Downes Ranch | (no spot) around Rhodes, (no spot) west of Van Horn, (no spot) ranches | |
| Panther | AGREES | Bolger Glade, Lagras | Bolger Glade (south of), (no spot) Lemoyne wetlands | |
| Pig | PARTIAL | Downes Ranch | (no spot) east of Saint Denis, (no spot) New Hanover ranches | |
| Pronghorn | PARTIAL | Flat Iron Lake north shore | (no spot) grasslands of New Hanover, West Elizabeth, New Austin | Regions only |
| Rabbit | NOT COVERED | Bolger Glade | none | "Everywhere" |
| Raccoon | PARTIAL | Radley's Pasture, Dakota River | (no spot) forests in Lemoyne, New Hanover, West Elizabeth | Regions only |
| Ram | PARTIAL | Cattail Pond | Grizzlies, (no spot) southwest of Tumbleweed, (no spot) New Austin | |
| Sheep | PARTIAL | Cattail Pond | (no spot) New Austin, (no spot) New Hanover ranches, Grizzlies | |
| Snake | PARTIAL | Bluewater Marsh | (no spot) Lemoyne swamps, (no spot) Roanoke Ridge shores, Armadillo | |
| Squirrel | DISAGREES | Clemens Point | Annesburg (north of), Little Creek River (north of), (no spot) forests | |
| Wolf | PARTIAL | Aurora Basin, Grizzlies West, Little Creek River, O'Creagh's Run | Cumberland Forest, (no spot) north of "O" in Ambarino, (no spot) West Elizabeth | |
| Skunk | NEW DATA | none | (no spot) near Rhodes, Caliga Hall, Annesburg area, west of Blackwater | |
| Opossum | NEW DATA | none | Annesburg (north of), Flat Iron Lake north shore, (no spot) Ambarino, southern New Austin | |
| Rat | NEW DATA | none | (no spot) Saint Denis, Armadillo, (no spot) cave behind Elysian Pool | |
| Hawk | NEW DATA | none | (no spot) eastern New Hanover, New Austin; Flat Iron Lake north shore | |
| Turkey | NEW DATA | none | (no spot) around Valentine, Rhodes, near Austin | |
| Eagle | NEW DATA | none | (no spot) mountains of Ambarino and New Hanover | |
| Raven | NEW DATA | none | (no spot) west of Blackwater | |
| Robin | NEW DATA | none | (no spot) Braithwaite Manor, Rhodes, Fort Riggs | |
| Oriole | NEW DATA | none | (no spot) north of Rhodes, river west of Valentine | |
| Loon | NEW DATA | none | Flat Iron Lake islands | |
| Condor | NEW DATA | none | (no spot) Tumbleweed | |
| Vulture | NEW DATA | none | (no spot) Strawberry/Owanjila, south of Armadillo | |
| Seagull | NEW DATA | none | Bluewater Marsh, Lagras, (no spot) Saint Denis docks, Flat Iron Lake NW shore | |
| Pheasant | NEW DATA | none | (no spot) southwest of Valentine | |
| Sparrow | NEW DATA | none | (no spot) Braithwaite Manor, grasslands | |
| Cedar Waxwing | NEW DATA | none | (no spot) Flat Iron Lake NW shore, Braithwaite Manor | |
| Blue Jay | NEW DATA | none | (no spot) south of Valentine, Rhodes; Annesburg | |
| Quail | NEW DATA | none | (no spot) northeast of Blackwater, New Austin | |
| Duck | NEW DATA | none | (no spot) Lemoyne swamps, east of Annesburg, river southwest of Valentine | |
| Chicken | NEW DATA | none | (no spot) Heartlands, near Blackwater, west of Van Horn | |
| Crow | NOT COVERED | none | none | |
| Cardinal | NEW DATA | none | (no spot) southwest of Valentine, Van Horn, north of Rhodes | |
| Woodpecker | NEW DATA | none | (no spot) New Hanover forests, Roanoke Ridge | |
| Pigeon | NEW DATA | none | Dakota River (north of Bard's Crossing) | |
| Rooster | NEW DATA | none | Flat Iron Lake north shore, Lagras (east of), (no spot) west of Van Horn | |
| Songbird | NEW DATA | none | (no spot) Braithwaite Manor, forests | |
| Goose | NEW DATA | none | (no spot) NW shore Flat Iron Lake, "N" in Hanover | |
| Owl | NEW DATA | none | (no spot) west of Blackwater, east of Flat Iron Lake | |

## Summary

- **AGREES (7):** Alligator, Armadillo, Bison, Black Bear, Peccary, Iguana, Panther
- **PARTIAL (19):** Badger, Beaver, Boar, Buck, Cougar, Coyote, Deer, Elk, Fox, Gila Monster, Moose, Ox, Pig, Pronghorn, Raccoon, Ram, Sheep, Snake, Wolf
- **DISAGREES (4):** Bull, Goat, Muskrat, Squirrel
- **NEW DATA (26):** Grizzly Bear, Skunk, Opossum, Rat, and 22 birds
- **NOT COVERED (3):** Cow, Rabbit, Crow
