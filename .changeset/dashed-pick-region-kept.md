---
'@weasel-js/core': patch
---

Picking a node with a dashed stroke builds its dash region once, not on every pick.

Each hover or click on a dashed stroke rebuilt the outline of every dash before testing the point: 5.9 ms per pick for a 100 × 60 rounded rect with a `[10, 30]` dash under a skewing pose, against 0.008 ms for the test itself (measured on one machine). The region is now kept per node, as its silhouette is, and rebuilt when its data, pose, inherited paint or view scale changes; a derived path's parts keep theirs per part. It holds one region per dashed node picked.

<!-- entry: perf -->
