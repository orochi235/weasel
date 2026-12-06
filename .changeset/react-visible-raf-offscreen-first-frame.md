---
'@weasel-js/react': patch
---

A `useVisibleRaf` loop whose target starts outside the viewport, or is swapped for one that does, runs no frame before the target's first intersection report.

<!-- entry: fix perf -->
