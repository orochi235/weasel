---
'@weasel-js/paint': major
---

`lerpPremultiplied` requires four-channel RGBA tuples for both colors.

Declare each endpoint as `readonly [number, number, number, number]` and supply alpha explicitly. Use alpha 1 for an opaque color.

<!-- entry: rank=3 breaking fix -->
