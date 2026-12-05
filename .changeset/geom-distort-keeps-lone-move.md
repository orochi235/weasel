---
'@weasel-js/geom': patch
---

`zigzagPath`, `roughenPath`, and `puckerBloatPath` keep a subpath with no segment, a lone `M`, where it was, where they dropped it.

<!-- entry: fix -->
