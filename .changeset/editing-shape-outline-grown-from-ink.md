---
'@weasel-js/editing': minor
---

A shape-following selection outline is drawn on the GPU from the ink itself: selecting or moving many curved paths no longer stalls.

The outline follows every miter, cap and arrowhead as the canvas draws them. Where selected nodes overlap, they share one outline, which no longer crosses the ink of another selected node. An outline stroke with a `dash` or an `align` other than `'outer'` is still traced along each node's edge.

<!-- entry: rank=10 behavior visual perf pick -->
