---
'@weasel-js/renderer': patch
---

`MeshGradientPaint`'s fields are readonly: a mesh paint is not changed once drawn, since the renderer keeps its bake per paint object, so new patches or a new `interpolate` go in a new paint.

Code that assigned to `patches`, `interpolate` or `units` in place, which left the old bake on screen, now fails to typecheck; build a new paint with the change instead.

<!-- entry: fix -->
