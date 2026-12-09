---
'@weasel-js/core': patch
---

A contribution whose `beforePaint` or `afterPaint` throws on every frame is reported once for that contribution and phase, even when its hook is a new function on each render.

<!-- entry: fix -->
