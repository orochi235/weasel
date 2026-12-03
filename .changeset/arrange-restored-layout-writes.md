---
'@weasel-js/core': minor
---

A container arrangement undone or redone after a history restore writes its poses the way it did before the reload.

The arrange op writes through an adapter's new optional `setLayoutPose(id, pose)`, else its `setPose`. Every scene-built adapter (`sceneMutators`, and so the canvas and commit adapters) has `setLayoutPose`; an adapter of your own that edits containers with layouts needs one of the two.

<!-- entry: fix api -->
