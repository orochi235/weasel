---
'@weasel-js/animator': patch
---

A compositor spring's `setTarget` called from its own `onDone` is ignored, as a main-thread spring's is, rather than moving the target to the new destination with nothing animating it.

<!-- entry: fix -->
