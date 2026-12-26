---
'@weasel-js/editing': patch
---

An insert released after its container, turn, or params changed is shaped again, and Shift+wheel shows the behaviors the turn at once

The release no longer commits a frame shaped for the previous container, rotation, or params when only those changed: the end snaps in the container it commits into, and behaviors judge the shape as committed. `insert.rotate` shapes the last move again, so a behavior's view of the turned shape is current before the release.

<!-- entry: fix -->
