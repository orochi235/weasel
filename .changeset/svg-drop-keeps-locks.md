---
'@weasel-js/svg': patch
---

Dropping an SVG onto the canvas keeps the locks it saved: a node written locked arrives locked, in the same undo step as the insert.

<!-- entry: fix -->
