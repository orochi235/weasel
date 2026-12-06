---
'@weasel-js/svg': patch
---

An open path that leaves its open subpaths unfilled exports with `fill="none"` even when it takes its fill from its group, so SVG no longer fills it closed.

<!-- entry: fix visual -->
