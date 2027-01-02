---
'@weasel-js/renderer': patch
---

A gradient keeps every band and hard stop at any zoom, however narrow the band.

A hard stop is one pixel sharp instead of smearing across 1/256 of the gradient, so a soft edge now wants two stops a little apart.

<!-- entry: rank=5 fix visual -->
