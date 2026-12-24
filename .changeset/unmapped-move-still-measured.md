---
'@weasel-js/gestures': patch
---

A pointer moving where the surface maps to nothing still updates its held position, a multitouch tap's travel, and the drag threshold.

A press that crosses the drag threshold there no longer clicks or long-presses, and opens its drag at the next move
that maps.

<!-- entry: fix -->
