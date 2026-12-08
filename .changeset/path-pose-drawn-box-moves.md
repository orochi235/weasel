---
'@weasel-js/core': patch
---

Moving a stroked path-posed node no longer measures its stroke again: its drawn box, which selection handles and snapping read, moves with it.

<!-- entry: perf -->
