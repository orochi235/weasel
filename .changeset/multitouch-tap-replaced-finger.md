---
'@weasel-js/gestures': patch
---

A multi-finger tap still fires when a finger lifts and another lands elsewhere under the same pointer id, rather than reading the new finger as one that moved.

<!-- entry: fix -->
