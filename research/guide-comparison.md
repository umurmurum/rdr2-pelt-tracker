# Animal habitats: official guide vs. data.js — 2026-12-20

Source: the official Piggyback strategy guide (`guide_RDR2.pdf`), "Animal Parts & Habitat", pages 148–161 of the book (PDF pages 74–80). Each animal has a world map with its habitat marked in red.

## Method

1. Read the 76 habitat maps out of the PDF's page images.
2. Lined each map up with the app's `map.jpg` by matching water outlines (lakes and rivers). Every map aligned with a score of 0.95–0.97. I checked the bison, beaver, grizzly and wolf maps visually.
3. Converted the red habitat marks to app map coordinates.
4. For each animal, a named spot in `SPOTS` counts as habitat when at least 4 sampled guide pixels fall within 80 map pixels of it.

## How to read the table

- **Kept:** spots in `data.js` that the guide confirms.
- **Guide adds:** spots with guide habitat that `data.js` doesn't list, densest first.
- **Weak or near miss:** a `data.js` spot with only a few guide marks nearby, or with the nearest mark 80–130 px away. The number is the distance to the nearest mark. Most likely the same area, either at the edge of the habitat or with the spot placed a little off.
- **Guide shows nothing near:** a `data.js` spot more than 130 px from any guide mark. These conflict with the guide.
- **Coverage:** the share of the animal's guide habitat that lies near any named spot. A low number means the app has no spot for parts of the habitat.

Distances are in app map pixels; the map is 2000 px wide.

| Animal | Status | Kept | Guide adds | Weak or near miss | Guide shows nothing near | Coverage |
|---|---|---|---|---|---|---|
| Alligator | Incomplete | Bayou Nwa, Braithwaite coast | Lagras, Ringneck Creek, Bluewater Marsh, Scarlett Meadows | – | – | 86% |
| Armadillo | Incomplete | Armadillo | Cholla Springs, Lake Don Julio, Benedict Point, Plainview | – | – | 68% |
| Badger | Incomplete | Upper Montana River, Tall Trees, Scarlett Meadows | Bolger Glade, Heartland Overflow, Twin Stacks Pass, Dewberry Creek, Aurora Basin, Eris Field, Ringneck Creek, Armadillo (+10 more) | Grizzlies East (103) | – | 65% |
| Bear | No data | – | Tall Trees, Cumberland Forest, Cotorra Springs, Cattail Pond, Aurora Basin, O'Creagh's Run, Black Bone Forest, Downes Ranch (+1 more) | – | – | 70% |
| Beaver | Incomplete | Owanjila, Upper Montana River | Kamassa River | Lake Isabella (38) | – | 71% |
| Bison | Incomplete | Twin Stacks Pass, Great Plains, Flatneck Station | Carmody Dell | Heartland Overflow (43) | – | 100% |
| Black Bear | Incomplete | Big Valley | Little Creek River, Aurora Basin, Tall Trees, Owanjila, Lagras, Kamassa River | Black Bone Forest (54) | – | 79% |
| Blue Jay | No data | – | Dakota River, Twin Stacks Pass, Downes Ranch, Annesburg, Scarlett Meadows, Aurora Basin, Roanoke Ridge, Kamassa River (+10 more) | – | – | 65% |
| Boar | Incomplete | Bluewater Marsh, Kamassa River, Scarlett Meadows | Bolger Glade, Bayou Nwa, Eris Field, Lagras, South of Blackwater, Big Valley, Ringneck Creek, Upper Montana River (+3 more) | – | – | 82% |
| Buck | Incomplete | Ringneck Creek | Eris Field, Cumberland Forest, Annesburg, Dewberry Creek, Roanoke Ridge, Tall Trees, Dakota River, Clemens Point (+9 more) | – | – | 67% |
| Bull | Incomplete | Carmody Dell | Little Creek River, Bayou Nwa | – | – | 100% |
| Cardinal | No data | – | Downes Ranch, Dakota River, Flatneck Station, Twin Stacks Pass, Roanoke Ridge, Scarlett Meadows, Aurora Basin, Little Creek River (+11 more) | – | – | 70% |
| Cedar Waxwing | No data | – | Cattail Pond, Benedict Point, Downes Ranch | – | – | 57% |
| Chicken | No data | – | Twin Stacks Pass, Lagras, Heartland Overflow, Flatneck Station, Armadillo | – | – | 43% |
| Condor | No data | – | – | – | – | 0% |
| Cougar | Incomplete | Benedict Point, Tall Trees, South of Blackwater, Cholla Springs | Big Valley, Owanjila, Aurora Basin, Roanoke Ridge, Plainview | Black Bone Forest (115), Little Creek River (92) | – | 75% |
| Cow | Incomplete | Carmody Dell | Little Creek River, Bayou Nwa, Ringneck Creek, Kamassa River, Downes Ranch, Great Plains | – | – | 83% |
| Coyote | Incomplete | Eris Field, Armadillo | Cumberland Forest, Kamassa River, Upper Montana River, Roanoke Ridge, Big Valley, Dewberry Creek, Tall Trees, Bolger Glade (+19 more) | – | – | 69% |
| Crow | No data | – | Kamassa River, Grizzlies East, Eris Field, Annesburg, Carmody Dell, Scarlett Meadows, Bolger Glade, Downes Ranch (+24 more) | – | – | 61% |
| Deer | Incomplete | Dewberry Creek, Scarlett Meadows, Roanoke Ridge | Kamassa River, Cumberland Forest, Annesburg, Eris Field, Bolger Glade, Radley's Pasture, Dakota River, O'Creagh's Run (+18 more) | – | – | 67% |
| Duck | No data | – | Dakota River, Owanjila, Ringneck Creek, O'Creagh's Run, Kamassa River, Lagras, Upper Montana River, Annesburg (+5 more) | – | – | 73% |
| Eagle | No data | – | Dakota River, Annesburg, Roanoke Ridge, Cotorra Springs, Owanjila, Cattail Pond, Twin Stacks Pass, Aurora Basin (+9 more) | – | – | 70% |
| Elk | Incomplete | Cattail Pond, Little Creek River, Dakota River, Cumberland Forest, Annesburg | Upper Montana River, Roanoke Ridge, Tall Trees, Aurora Basin, O'Creagh's Run, Black Bone Forest, Owanjila, Cotorra Springs (+2 more) | Big Valley (55) | – | 73% |
| Fox | Incomplete | Owanjila | Upper Montana River, Kamassa River, Tall Trees, Cumberland Forest, Dakota River, Annesburg, Dewberry Creek, Clemens Point (+27 more) | – | – | 62% |
| Gila Monster | Incomplete | Lake Don Julio | Cholla Springs, Armadillo, Benedict Point, Plainview | – | – | 56% |
| Goat | Incomplete | – | Lagras, Heartland Overflow, Bayou Nwa | Downes Ranch (5) | – | 52% |
| Goose | No data | – | Carmody Dell, Cattail Pond | – | – | 43% |
| Hawk | No data | – | Lake Don Julio, Roanoke Ridge, Upper Montana River, Armadillo, Lake Isabella, Aurora Basin, Tall Trees, Dakota River (+6 more) | – | – | 64% |
| Iguana | Incomplete | Plainview, Flat Iron Lake islands | Cholla Springs, Benedict Point, Armadillo, Lake Don Julio | – | – | 46% |
| Loon | No data | – | Owanjila, Roanoke Ridge, Flat Iron Lake islands, Kamassa River, Dakota River, Upper Montana River, Aurora Basin, O'Creagh's Run (+3 more) | – | – | 74% |
| Moose | Incomplete | – | Upper Montana River, Downes Ranch, Tall Trees, Aurora Basin, Roanoke Ridge, Dakota River | Owanjila (103) | – | 71% |
| Muskrat | Incomplete | Bluewater Marsh | Bayou Nwa, Dakota River, Owanjila, Kamassa River, Plainview, Lagras, Roanoke Ridge, Annesburg (+12 more) | – | – | 62% |
| Opossum | No data | – | Big Valley, Lagras, Plainview, Eris Field, Great Plains, Flatneck Station, Ringneck Creek, Bolger Glade (+3 more) | – | – | 64% |
| Oriole | No data | – | Flatneck Station, Tall Trees, Cotorra Springs, Twin Stacks Pass, Dakota River, Ringneck Creek, Flat Iron Lake islands, Roanoke Ridge (+1 more) | – | – | 68% |
| Owl | No data | – | Tall Trees, Aurora Basin, Cumberland Forest, Upper Montana River, Downes Ranch, Kamassa River, Flatneck Station, Little Creek River (+8 more) | – | – | 76% |
| Ox | Incomplete | Downes Ranch | Scarlett Meadows, Little Creek River, Carmody Dell, Ringneck Creek, Clemens Point, Bolger Glade | – | – | 55% |
| Panther | Incomplete | Bolger Glade | Bluewater Marsh, Bayou Nwa | Lagras (36) | – | 100% |
| Peccary | Incomplete | Benedict Point | Cholla Springs, Plainview | – | – | 63% |
| Pheasant | No data | – | Carmody Dell, Heartland Overflow, Downes Ranch | – | – | 98% |
| Pig | Incomplete | Downes Ranch | Bayou Nwa, Flatneck Station, Armadillo, Kamassa River, Scarlett Meadows | – | – | 52% |
| Pigeon | No data | – | Annesburg, Dakota River | – | – | 27% |
| Pronghorn | Incomplete | Flat Iron Lake north shore | Flatneck Station, Black Bone Forest, Little Creek River, Dakota River, Benedict Point, Great Plains, Armadillo, Downes Ranch (+5 more) | – | – | 58% |
| Quail | No data | – | Dakota River, Carmody Dell, Black Bone Forest | – | – | 47% |
| Rabbit | Incomplete | Bolger Glade | Kamassa River, Annesburg, Dewberry Creek, Eris Field, Upper Montana River, Dakota River, Scarlett Meadows, Downes Ranch (+27 more) | – | – | 63% |
| Raccoon | Incomplete | Radley's Pasture, Dakota River | Kamassa River, Cumberland Forest, Scarlett Meadows, Flatneck Station, Upper Montana River, Annesburg, Dewberry Creek, Bolger Glade (+20 more) | – | – | 69% |
| Ram | Incomplete | Cattail Pond | Grizzlies East, Big Valley, Benedict Point, Plainview, Owanjila, Black Bone Forest, Aurora Basin, Cumberland Forest (+3 more) | – | – | 53% |
| Rat | No data | – | Kamassa River, Upper Montana River, Cumberland Forest, Roanoke Ridge, Dewberry Creek, Eris Field, Bolger Glade, Annesburg (+14 more) | – | – | 66% |
| Raven | No data | – | Great Plains, Aurora Basin, Cattail Pond, Eris Field | – | – | 69% |
| Robin | No data | – | Annesburg, Kamassa River, Roanoke Ridge, Dakota River, Scarlett Meadows, Flatneck Station, Cumberland Forest, Downes Ranch (+20 more) | – | – | 67% |
| Rooster | No data | – | Bayou Nwa, Flatneck Station, Great Plains | – | – | 50% |
| Seagull | No data | – | Flat Iron Lake islands, South of Blackwater, Radley's Pasture, Clemens Point, Flat Iron Lake north shore, Annesburg, Flatneck Station | – | – | 37% |
| Sheep | Incomplete | Cattail Pond | Grizzlies East, Aurora Basin, Plainview, Big Valley, Cotorra Springs, Black Bone Forest, Owanjila, Cumberland Forest (+3 more) | – | – | 53% |
| Skunk | No data | – | Kamassa River, Cumberland Forest, Roanoke Ridge, Upper Montana River, Annesburg, Bolger Glade, Flatneck Station, Tall Trees (+23 more) | – | – | 65% |
| Snake | Incomplete | Bluewater Marsh | Upper Montana River, Lagras, Kamassa River, Owanjila, Bayou Nwa, Cholla Springs, Cattail Pond, Armadillo (+24 more) | – | – | 65% |
| Songbird | No data | – | Tall Trees, Annesburg, Twin Stacks Pass, Roanoke Ridge, Downes Ranch, Carmody Dell, Eris Field, Upper Montana River (+20 more) | – | – | 65% |
| Sparrow | No data | – | Scarlett Meadows, Dakota River, Downes Ranch, Carmody Dell, Kamassa River, Bolger Glade, Flatneck Station, Cumberland Forest (+19 more) | – | – | 62% |
| Squirrel | Incomplete | Clemens Point | Kamassa River, Roanoke Ridge, Annesburg, Upper Montana River, Cumberland Forest, Eris Field, Downes Ranch, Bolger Glade (+26 more) | – | – | 59% |
| Turkey | No data | – | Kamassa River, Upper Montana River, Cumberland Forest, Eris Field, Bolger Glade, Owanjila, Radley's Pasture, Roanoke Ridge (+18 more) | – | – | 73% |
| Vulture | No data | – | Armadillo, Benedict Point, Plainview, Kamassa River, Dewberry Creek, Great Plains, Lagras | – | – | 55% |
| Wolf | Has areas the guide lacks | Aurora Basin | – | Little Creek River (66), O'Creagh's Run (90) | Grizzlies West (131) | 62% |
| Woodpecker | No data | – | Roanoke Ridge, Cumberland Forest, Kamassa River, Cotorra Springs, Upper Montana River, Dakota River, Annesburg, Cattail Pond (+23 more) | – | – | 63% |

## Notes

- Legendary animals aren't included. Their start points come from a separate guide page (book p. 155, PDF page 81), which can be checked later.
- The guide marks habitat at regional scale, so a single spot that is "near" counts as the same area.
- Wide-ranging animals (deer, fox, rabbit, songbirds and others) have habitat across most of the map. For those, a long spot list is accurate, but it says less about where to go.
