---
'@weasel-js/routing': patch
---

A drag that hands itself off is given its own copy of the trail at `onEnd`, as every ending drag is, rather than the array its last `onMove` was handed.

<!-- entry: fix -->
