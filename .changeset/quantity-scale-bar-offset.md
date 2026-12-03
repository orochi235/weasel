---
'@weasel-js/quantity': patch
---

`scaleBar` measures a scope by its factors alone, so a scope whose offset is large (1e16) no longer reads every length as zero pixels.

<!-- entry: fix -->
