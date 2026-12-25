---
'@weasel-js/animator': patch
---

`animator.loop` throws for a pass that is the loop itself, or a loop leading back to it, and ends the loop.

<!-- entry: fix behavior -->
