---
'@weasel-js/geom': patch
---

`tessellate` keeps the stencil for an even-odd fill whose outlines touch along many shared stretches, rather than spending past `MAX_EVENODD_RESOLVE_WORK` to resolve it.

<!-- entry: fix perf -->
