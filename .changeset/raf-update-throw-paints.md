---
'@weasel-js/react': patch
---

A paint loop an update-phase `useVisibleRaf` frame asked for still paints in that animation frame when the update throws after asking.

<!-- entry: fix -->
