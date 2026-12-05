---
'@weasel-js/core': patch
---

A tile baked in parts keeps its progress while it was asked for in the last frame, so a costly tile finishes during a steady pan rather than starting over whenever another tile is asked for first; a tile asked for first meanwhile bakes only whole. A part bake that goes a whole frame unasked, as once the view zooms past `maxLevel`, is thrown away, so the canvas stops drawing frames for it.

<!-- entry: fix -->
