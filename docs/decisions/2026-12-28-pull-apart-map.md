# Pull-apart map, 28 December 2026

Risk: medium (one new chart). Asked for by the owner on 28 December 2026.

## What people can do afterwards
Take a place to pieces: sea, land, steep land, roads and buildings float apart, each on its own sheet. Turn it, slide it apart or together, tap a layer to see it alone and read what it is.

## Decisions
- New file `v1/pullapart.js`, class prefix `pa-`. Nothing in `/v1/` changes for other charts.
- Drawn in real 3D with the browser's own WebGL and no library. It draws only when something changes, so it does not use the battery while it is still.
- Where WebGL is missing or fails, the same layers are drawn flat from above and every layer button still works. The turning and pulling controls go. Never a blank box.
- A finger moving up or down scrolls the page; sideways turns the map.
- It pulls itself apart once when first seen. For people who ask for less motion it is simply apart from the start.
- Levuka is real: heights Copernicus GLO-30, roads and buildings OpenStreetMap (17 December 2026). The slope is worked out from those heights on a 25 metre grid, so it shows hillsides, not banks or cliffs. The shore is approximate, building heights are estimates, trees are only for looks.
