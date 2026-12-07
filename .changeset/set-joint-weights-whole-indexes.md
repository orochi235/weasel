---
'@weasel-js/animator': patch
---

`setJointWeights` leaves out a point index that is not a whole number, as it does one past the path's end, rather than adding a stray property to the weight array.

<!-- entry: fix -->
