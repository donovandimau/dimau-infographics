# Review rules

Mistakes already made in this project, one line each, so they are not made twice. Read this before changing or reviewing anything.

**Adding one:** when a bug, a regression or a screen fault is found, add a line in the same update that fixes it: what to do, then (what happened, date). Never remove a line without saying why in the update. If a text pattern can catch it in every app, add a standing check in Dimau Ops as well (`docs/STANDING_CHECKS.md` there).

- Hide the name of a picture when the picture is covered (Beforeafter kept both names showing, so one sat on the wrong picture, 2026-12-28).
- Place points by the picture, not by its frame: a phone may show less of the picture (points on Beforeafter slid off their spot, found before release, 2026-12-28).
- Look for the chart in `catalog.json` before building one (a before and after slider was asked for and was already here, 2026-12-28).
- After waiting for a picture, check that the same run is still the one going (pause and play during a slow picture started two runs in Buildup, found before release, 2026-12-28).
- After telling an app about a step, check that it did not stop, restart or remove the chart before going on (Buildup kept saying Pause after an app moved it, found before release, 2026-12-28).
- When a movement is cut short by another, start from where the drawing is, not from where it was going (two quick turns made Pullapart jump, found before release, 2026-12-28).
- Fit the whole picture in a fallback view: the smaller of the two scales, never the larger (Pullapart's flat view lost its sides on a phone, found before release, 2026-12-28).
- When one thing is changed part way through a movement, leave the rest of the movement running (turning Pullapart while it opened made the layers jump, found before release, 2026-12-28).
- When lettering sits on a coloured part, check it again with colours the chart was not designed for (dark names on navy, white names on yellow, found while building the brand kit, 2026-12-28).
- A pattern that allows "./" and "/" must not also let "//" through: that is another website's address (the brand kit's logo check, found before release, 2026-12-28).
- `v1/stagepath.css` is kept by hand: change it whenever STYLE in `stagepath.js` changes (missed in the brand kit, found by the style check, 2026-12-28).
- Put a name from an app's data into `var(--...)` only through `CSS.escape`: a space in it loses the colour, brand or no brand (timelines, found before release, 2026-12-28).
- A setting for the whole page must also reach charts that are still downloading, and a refused setting must leave the last good one in place (brand kit, found before release, 2026-12-28).
- Chart colours are bright and lively, never navy, maroon, dark green, grey or brown. Take them from the app's logo, not from its text colours (Donovan, 29 December 2026).
- Never set `style.cssText` on a box a chart is mounted in: it wipes the app's colours (ready-made charts, found before release, 2026-12-29).
- A band that runs from one bright colour to another goes muddy in the middle: mix it `in oklch`, and look at it (found before release, 2026-12-29).
- Try every chart with short names, long names and values at both ends: labels were cut or hidden in Barchart, Dumbbell and Dial (2026-12-29).
