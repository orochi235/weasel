---
'@weasel-js/pdf': patch
---

A gradient fading to a transparent stop exports to PDF in its neighbor's color, as it draws on the canvas, rather than graying toward black.

<!-- entry: fix visual -->
