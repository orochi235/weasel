---
'@weasel-js/animator': patch
---

A compositor run whose element target's `style` throws as it ends or is canceled still cancels its browser animation and frees the target, and the throw goes on to the caller.

<!-- entry: rank=-5 fix -->
