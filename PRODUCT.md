# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: static HTML/CSS/JS opened locally from this folder, plus Leaflet for the map. It needs no build step and no server, and it suits a one-person local tool.

## Users
One player working toward story-mode completion in Red Dead Redemption 2. The tracker sits on a second monitor beside the game and gets glanced at between hunts.

## Product Purpose
It tracks every Trapper item (legendary pelts included) and every Pearson camp upgrade. It turns whatever is left into one list of the animals and parts still needed, and shows on the real in-game map where to find them. It succeeds when the player knows, at a glance, where to ride next for the best return on their time.

## Positioning
Community spreadsheets are static, and RDOMap is clunky. This tool connects three things: the items you want → the parts they need → the regions that supply the most of those parts. The player can flag the sets they care about as "to be hunted", and the tool ranks regions by how many still-needed parts they offer.

## Operating Context
- Used during play, on a second monitor, with mouse input and short glances.
- Two hunting modes:
  - Area-first: pick the region that covers the most flagged needs.
  - Item-first: chase one specific item the player wants badly.

## Capabilities and Constraints
- Every item has three states:
  - not started
  - to be hunted (flagged)
  - done
- Progress saves automatically to browser storage on every change. There is no Save button and no import or export. Losing progress is acceptable.
- Trapper items need perfect pelts. Pearson accepts any quality.
- Legendary animals are in scope.
- Guarma is out of scope: it's story-only, and nothing in it is needed for completion.
- Data sources: IGN's Trapper guide and Camp Upgrade guide, plus RDO map resources for habitats. Recipe data is never written from memory, and anything unconfirmed is marked unverified.
- Runs locally only and is not hosted.

## Evidence on Hand
- The player's own full map image, 2000×1883 (to be copied into this folder).
- The player's spreadsheet of trapper feather and hide totals, plus Pearson's hides, antlers and carcasses per animal. This is a cross-check for the IGN data.
- There is no habitat data yet. It must be sourced, not invented.

## Product Principles
- At a glance beats thorough: answer "where do I ride next?" first.
- The real game map is the anchor, not a schematic.
- Saving is invisible and automatic.
- Show only what the player has said they want, and keep the full list one step away.

## Brand Commitments
- The design system is shadcn/ui: minimal, contemporary and clinically plain.
- The palette is taken from the player's sepia map: parchment, ink blacks and grey water.
