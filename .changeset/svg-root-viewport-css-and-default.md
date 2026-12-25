---
'@weasel-js/svg': patch
---

Percentages in an imported SVG resolve against the root's CSS `width` and `height`, or 300 × 150 where nothing sizes it, the same size its media queries read.

<!-- entry: fix behavior -->
