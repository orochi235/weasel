---
'@weasel-js/animator': patch
---

`setJointWeights` takes a NaN weight as 0, so the point keeps following its other joints instead of losing every weight.

<!-- entry: fix -->
