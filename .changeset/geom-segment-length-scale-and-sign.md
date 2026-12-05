---
'@weasel-js/geom': patch
---

`segmentLength` and `segmentTAtLength` measure a segment whose squared speed overflows or underflows, such as a line 1e160 long, rather than reading it as infinite or short. `segmentLength` over a reversed interval reads the forward length negated on a curve, as it already did on a line, where a curve read 0.

<!-- entry: fix -->
