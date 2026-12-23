---
"@weasel-js/core": minor
"@weasel-js/editing": minor
"@weasel-js/kernel3d": minor
---

A 3D drag holds its place when its pane collapses, from the first move on. `PoseDescriptor` gains an optional `forGesture()`, which returns the descriptor one gesture uses from press to release. Move, resize, rotate, and clone ask for it through the new `poseDescriptorForGesture(descriptor)`, and a descriptor that wraps another should wrap it too.

<!-- entry: fix api -->
