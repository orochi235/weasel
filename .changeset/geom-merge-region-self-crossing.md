---
'@weasel-js/geom': patch
---

`mergeRegion` cuts a curve where it crosses itself, so a looping curve's lobes come out as separate outlines rather than kept or dropped whole.

<!-- entry: fix -->
