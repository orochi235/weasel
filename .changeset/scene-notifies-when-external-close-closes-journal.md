---
"@weasel-js/core": patch
---

Scene subscribers hear when closing an accessor journal directly closes a journal opened inside it on `scene.history`, so `canUndo` reads fresh.

<!-- entry: fix -->
