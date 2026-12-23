---
'@weasel-js/core': minor
---

Removing a group ends the pose glides of everything inside it. Each `RemovedNode` that `scene.onPoseWrite` reports now has its `id`, descendants included.

<!-- entry: fix api -->
