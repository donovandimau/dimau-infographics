# Ready-made charts, 29 December 2026

Risk: medium (a new page). Asked for in the owner's feature list (D2, library of tested examples) and approved for building on 29 December 2026.

## What people can do afterwards
Open `/examples/`, find a job such as "What will this loan really cost?", type their own numbers, watch the chart change, then copy the words that ask for it or the code that puts it in an app.

## Decisions
- 24 examples, three for each of the eight flagship apps, each in that app's own colours and logo.
- One list, `scripts/build-examples.mjs`, writes `public/examples/examples.json`. It refuses an example with a missing number, an unknown chart or words that leave a number out.
- The starting numbers are the boxes people type in. The chart and the words follow them.
- A number the chart cannot use is explained and never drawn. The last good chart stays.
- Charts are drawn only when they come near the screen.
- "Example" figures are made up and are not anyone's records. History, Bible and Levuka examples are real or can be counted.
- Nothing typed is sent or kept.

## Left out
- Saving someone's own examples, and sharing them. That belongs to Dimau Studio.

## To undo
Revert the pull request.
