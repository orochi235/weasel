---
'@weasel-js/geom': patch
---

`transformPath` and `translatePath` move the implicit start of an origin-free path that draws before its first `M`: the result is measured from an origin where (0, 0) lands, where that start stayed behind and bent the first segment and the closing edge.

<!-- entry: fix -->
