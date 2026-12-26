---
'@weasel-js/animator': patch
---

A custom color interpolator may reuse one output array: each anchor of a stagger paints its own progress, and a stagger calls it once for each progress it passes in a frame.

<!-- entry: fix -->
