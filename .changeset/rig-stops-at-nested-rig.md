---
'@weasel-js/core': minor
'@weasel-js/rig': patch
---

A rig leaves the nodes under a nested rig node, one with a `skeleton` of its own, to that rig. `rigFromNode` and `useRigNode` no longer bind them, removing a joint no longer strips their weights or bindings, and the weight brush no longer paints them. `rigMembersOf(scene, id)` lists the nodes a rig binds.

<!-- entry: fix api -->
