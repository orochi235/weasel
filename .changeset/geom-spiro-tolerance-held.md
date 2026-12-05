---
'@weasel-js/geom': patch
---

`spiroToPath` splits a segment into as many cubics as its `tolerance` needs, up to 1024 with a warning past that, where it stopped at 16 and missed the tolerance silently. A `tolerance` that is not positive and finite throws `RangeError`.

<!-- entry: fix -->
