---
"@weasel-js/core": patch
"@weasel-js/hud": patch
---

A pixel loupe gives a color in the last half pixel of its canvas, and reads the pixel under the aim rather than the nearest one.

`regionAround`, `regionOnCanvas`, and `devicePointOnCanvas` center on the device pixel holding the point. Pass `devicePointOnCanvas` the region's size as well as its corner to match `regionOnCanvas` at a fractional density.

<!-- entry: fix -->
