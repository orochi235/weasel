---
'@weasel-js/geom': patch
---

Booleans, trims, and cuts leave a corner expanded where the result doubles back along its cut, rather than folding it into a corner that draws a shorter outline.

<!-- entry: fix visual -->
