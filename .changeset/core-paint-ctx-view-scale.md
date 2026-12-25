---
'@weasel-js/core': minor
---

A node painter's context carries the view's per-axis zoom as `viewScale`, beside its mean `scale`

`NodePaintCtx.viewScale` is filled from the same view as `scale`; it is absent with no view, or where a caller passes its own `scale`. A painter drawing screen-sized marks that must keep their shape under unequal zoom maps its pixel offsets through it, as geom's `standoff` does.

<!-- entry: api -->
