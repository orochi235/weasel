---
'@weasel-js/kernel3d': minor
---

A 3D click passes through a solid the canvas gates out, such as one faded to zero alpha, to the solid behind it.

`createPickNearest` answers every node along the ray, back to front with the nearest last, as `geometry.pickEvery` takes them, rather than the nearest alone. Code that calls it directly reads the nearest as `pick(point).at(-1)`.

<!-- entry: fix api -->
