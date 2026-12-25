---
'@weasel-js/animator': patch
---

`animator.loop` throws for a pass that is the loop itself, or a loop whose passes lead back to it, and ends the loop, rather than waiting forever.

<!-- entry: fix behavior -->
