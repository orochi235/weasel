---
'@weasel-js/simulation': patch
---

A simulation node with a `NaN` position or velocity starts at 0, as a node missing the field does, so no force reads `NaN` on the first tick.

<!-- entry: fix -->
