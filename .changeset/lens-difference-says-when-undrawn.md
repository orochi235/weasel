---
'@weasel-js/labkit': patch
---

A lens's Difference view says so when it has no 2D canvas to compare the captures on, rather than showing its last diff.

`paintDifference` (from `@weasel-js/labkit/testing/lens`) returns null in that case, having cleared the canvas.

<!-- entry: fix -->
