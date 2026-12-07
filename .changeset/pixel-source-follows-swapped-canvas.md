---
'@weasel-js/labkit': minor
---

The pixel grid and Difference over a `<LensRegion source>` keep up when the region's canvas is swapped for another, or first appears.

`LensSource` has an optional `refresh()`, which reads a live getter again and tells subscribers when its answer changed; `<LensRegion>` calls it after each render.

<!-- entry: fix api -->
