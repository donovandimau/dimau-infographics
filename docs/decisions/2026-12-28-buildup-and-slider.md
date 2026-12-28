# Diagrams that build themselves, and a better before and after slider, 28 December 2026

Risk: medium (one new chart, one changed chart). Asked for by the owner on 28 December 2026.

## What people can do afterwards
- **Buildup (new):** watch a map or drawing put itself together one part at a time: land, then roads, then buildings, then names. Play it, step through it, or jump to any part.
- **Beforeafter (was already here):** tap numbered points to read what changed, on two pictures that keep the same shape on a phone; try it with two pictures of their own, which never leave the phone.

## Decisions
- Beforeafter is improved, not built again. Every new part is optional; old data draws as before. `change` keeps its payload; `mark` is new.
- Its name tags now go when their side is covered. Before, "Light theme" sat on the dark picture when the handle was at the end.
- Buildup joins `stories.js` (no new file). Each stage may bring a picture, drawn lines and shapes, names, or any mix. Everything is one drawing, so lines and names stay on the right spot at every size, and a phone can be given its own part of it (`narrow`).
- It never moves for people who ask for less motion: steps change at once and it does not start by itself.
- Play waits for the next picture to arrive. A picture that fails says so and the rest goes on.
- The Levuka example is real: land heights Copernicus GLO-30, roads and buildings OpenStreetMap (17 December 2026), drawn in Blender (`tools/levuka/`). The shore is approximate, building heights are estimates and roof colours are only for looks. The hillside pair in Beforeafter is an example, not a real place.
- No new library.
