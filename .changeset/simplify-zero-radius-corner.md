---
"@weasel-js/geom": patch
---

Simplifying a path keeps an anchor holding a corner shape whose radius is still zero, so the shape is there when a radius is set later.

<!-- entry: fix -->
