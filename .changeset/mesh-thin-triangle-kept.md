---
'@weasel-js/geom': patch
---

`trianglesToPath` keeps a thin triangle whose apex lies within rounding distance of its base, rather than folding the apex into the base and returning nothing.

<!-- entry: fix -->
