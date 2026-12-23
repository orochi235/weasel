---
'@weasel-js/core': patch
---

A rig shows and bakes only the nodes its current frame placed: one under a container flattened to nothing, or restored by an undo since the last frame, keeps its document pose, and releasing a rig whose `apply` threw leaves nothing behind.

<!-- entry: fix -->
