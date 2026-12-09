---
'@weasel-js/geom': patch
---

Reversing a closed contour that ends with a straight line back to its start keeps the start's corner shape, rather than taking the one stored on that line's end.

<!-- entry: fix visual -->
