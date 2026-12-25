---
"@weasel-js/renderer": patch
---

A text, path, or other command built while no 2D context can be had keeps its tile paint, and draws the tile once a later try rasterizes it.

`resolvePatternSpec` now gives a tile refused for now its handle, which draws nothing until then, where it returned `null`; it still returns `null` for a tile that can never rasterize.

<!-- entry: fix behavior -->
