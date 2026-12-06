---
'@weasel-js/geom': patch
---

`resolveSnap` takes hundreds of thousands of in-reach candidates for one probe without throwing a `RangeError`.

<!-- entry: fix -->
