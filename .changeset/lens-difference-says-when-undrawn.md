---
'@weasel-js/labkit': patch
---

A lens's Difference view says it has nothing to show where there is no 2D canvas to compare the captures on, rather than showing the last diff it drew.

`paintDifference` (from `@weasel-js/labkit/testing/lens`) returns null in that case, having cleared the canvas.

<!-- entry: fix -->
