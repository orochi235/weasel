---
'@weasel-js/core': patch
---

`regionAround` and `regionOnCanvas` return a region no larger than the target they read from, so a loupe over a pane smaller than its sample reads only that pane's pixels.

<!-- entry: fix -->
