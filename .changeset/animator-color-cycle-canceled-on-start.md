---
'@weasel-js/animator': patch
---

A `cycleVertexColors` cycle that an `animator.watch` listener cancels as it starts now removes its color override, rather than throwing and leaving the override painted.

<!-- entry: rank=-5 fix -->
