# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: static HTML/CSS/JS opened locally from this folder, plus Leaflet for the map. It needs no build step and no server, and it suits a one-person local tool.

## Users
One player working toward story-mode completion in Red Dead Redemption 2. The tracker sits on a second monitor beside the game and gets glanced at between hunts.

## Product Purpose
It tracks every Trapper item (legendary pelts included) and every Pearson camp upgrade, and shows on the real in-game map where every animal lives (from the official strategy guide) and where each legendary animal starts. It succeeds when the player can look up an animal and see where to ride at a glance. A Planner that ranks regions by what's still needed is planned as a separate module.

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
  - hunting (bow icon, settable per item or per set)
  - crafted
- Progress saves automatically to browser storage on every change. There is no Save button and no import or export. Losing progress is acceptable.
- Trapper items need perfect pelts. Pearson accepts any quality.
- Legendary animals are in scope.
- Guarma is out of scope: it's story-only, and nothing in it is needed for completion.
- Data sources: IGN's Trapper guide and Camp Upgrade guide, plus RDO map resources for habitats. Recipe data is never written from memory, and anything unconfirmed is marked unverified.
- Runs locally only and is not hosted.

## Evidence on Hand
- The player's own full map image, now 10000×9417 (`map.jpg`), served as tiles.
- The player's spreadsheet of trapper feather and hide totals, plus Pearson's hides, antlers and carcasses per animal. This is a cross-check for the IGN data.
- The official Piggyback strategy guide (PDF, local only). Its habitat maps are the source of `habitats.js`.

## Product Principles
- At a glance beats thorough: answer "where do I ride next?" first.
- The real game map is the anchor, not a schematic.
- Saving is invisible and automatic.
- Show only what the player has said they want, and keep the full list one step away.

## Brand Commitments
- The design system is shadcn/ui: minimal, contemporary and clinically plain.
- The palette is taken from the player's sepia map: parchment, ink blacks and grey water.
