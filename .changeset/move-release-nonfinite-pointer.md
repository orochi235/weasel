---
'@weasel-js/editing': patch
---

A move released at a point that is not a finite number tells its drop behaviors the last point it moved to, where the selection lands, rather than the point it refused.

<!-- entry: fix rank=-5 -->
