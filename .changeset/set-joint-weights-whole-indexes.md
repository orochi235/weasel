---
'@weasel-js/animator': patch
---

`setJointWeights` leaves out a point index that is not a whole number, as it does one past the path's end.

<!-- entry: fix -->
