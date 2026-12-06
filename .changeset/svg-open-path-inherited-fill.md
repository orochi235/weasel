---
'@weasel-js/svg': patch
---

An open path left unfilled exports with `fill="none"` even when its group sets a fill, so SVG no longer fills it.

<!-- entry: fix visual -->
