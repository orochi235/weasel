---
"@weasel-js/geom": patch
---

A fill's outlines with a gap between edges on one line no longer count as touching, so a large even-odd fill of them triangulates without the stencil.

<!-- entry: fix perf -->
