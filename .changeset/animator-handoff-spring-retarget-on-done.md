---
'@weasel-js/animator': patch
---

A compositor spring ignores `setTarget` from its own `onDone`, as a main-thread spring does. The target no longer jumps to the new destination.

<!-- entry: fix -->
