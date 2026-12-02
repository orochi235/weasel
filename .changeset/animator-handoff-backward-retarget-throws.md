---
'@weasel-js/animator': patch
---

`setTarget` and `setVelocity` on a compositor spring or coast that was taken back to the main thread while playing backward now throw, rather than doing nothing, until it reaches its start.

<!-- entry: fix behavior -->
