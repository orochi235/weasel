---
'@weasel-js/labkit': patch
---

A captured canvas read through a Pixels source stops copying its frames once nothing reads it, even when its first redraw ran a capture straight away.

<!-- entry: fix -->
