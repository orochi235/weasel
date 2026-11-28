---
'@weasel-js/core': patch
---

`useRigNode` keeps its rig while its node is deleted or has no skeleton, and reads it again when an undo brings it back.

<!-- entry: fix -->
