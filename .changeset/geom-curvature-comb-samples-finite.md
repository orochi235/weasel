---
'@weasel-js/geom': patch
---

`curvatureComb` and `combTeeth` throw a `RangeError` for a `samplesPerSegment` that is not a finite number, rather than running until memory runs out.

<!-- entry: fix behavior -->
