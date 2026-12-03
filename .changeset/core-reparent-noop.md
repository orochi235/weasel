---
'@weasel-js/core': patch
---

A `reparent` op that leaves a node under the parent it had, in the order it had there, reports a no-op, so history records no empty undo step.

<!-- entry: fix -->
