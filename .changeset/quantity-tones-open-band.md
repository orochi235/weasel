---
'@weasel-js/quantity': patch
---

A blended tone ramp whose first stop starts at `-Infinity` gives values in that band the first stop's color, not a garbage color from a NaN blend.

<!-- entry: rank=-5 fix -->
