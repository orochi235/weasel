---
'@weasel-js/core': patch
---

A canvas's tiled layers stay within the frame's tile and time budget together: once earlier layers have spent it, later ones draw from the tiles they hold and bake the next frame.

<!-- entry: fix perf -->
