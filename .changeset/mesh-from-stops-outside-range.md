---
'@weasel-js/renderer': minor
'@weasel-js/paint-kinds': minor
---

Converting a gradient whose stops lie outside 0 to 1 to a mesh keeps the colors the gradient shows at its edges.

`meshFromStops` and a paint kind's `fromStops` take the ramp's color space as an optional second argument, which `withPaintKind` passes from the paint's `interpolate`.

<!-- entry: fix visual api -->
