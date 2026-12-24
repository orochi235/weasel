---
'@weasel-js/ui': minor
'@weasel-js/ui-canvas': patch
---

An alias is drawn by the renderer for its own path, then its target's path, then its kind, wherever it is drawn. A `LeafRenderer` finds the alias's own path in `ctx.rowPath`, and `ctx.path` is still where the value lives.

<!-- entry: fix api -->
