---
'@weasel-js/quantity': patch
---

`scaleBar` labels a length passed in `lengths` with every place it is written with (`0.0625in`, not `0.063in`), and labels a large whole count of a unit whose factor is inexact in binary in that unit (`500cm` in a point-based system, not `196.85in`).

<!-- entry: rank=-5 fix -->
