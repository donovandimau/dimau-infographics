# The example pictures for Buildup, Beforeafter and Pullapart

Made with Blender's Python package (`bpy` 5.3.1). Both use the plants and scenes in `donovandimau/vanua-grow` (`src/planting/plants.py`, `src/land-cards/scenes.py`): put them beside these files.

- `levuka.py OUT [draft]` writes `levuka-land.png`, `levuka-roads.png`, `levuka-town.png` and `levuka.json` (where each road and name falls in the picture; the sample data was written from it). It reads four files in `/tmp/lev/`, all for longitude 178.79 to 178.86, latitude -17.715 to -17.65:
  - `heights.json` `{W,E,S,N,nx,ny,h}`: metres on a grid, south row first, from the app's own GLO-30 terrain, zoom 13
  - `roads.json` `[{n,h,t,c}]`: name, kind, rank and corners from the `fiji_roads` table (OpenStreetMap)
  - `b.json` `[{n,h,k,c}]`: name, height, kind and outline from the Fiji 3D Maps building snapshot of 17 December 2026 (OpenStreetMap)
  - `places.json`: the answer of `places_in_view` (OpenStreetMap)
- `slope.py OUT [draft]` writes the hillside, bare and planted. An example, not a real place.
- `levuka.py OUT top` writes the land and the sea from straight above and `top.npz` (heights, land and used places). `pullapart-data.py OUT` then writes the sample data and the three pictures of Pullapart (needs numpy and Pillow).
