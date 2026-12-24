---
'@weasel-js/plot': patch
---

Axis labels too crowded to read apart are thinned to every second, third, or later label, and every tick stays in place.

`axisMarks` writes a `<key>:label:<i>` mark only at the ticks it keeps, each `i` still its tick's index, and `axisRoom` measures only those labels.

<!-- entry: rank=10 fix visual -->
