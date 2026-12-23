---
'@weasel-js/core': minor
---

A node bound whole to a rig's joint is mirrored when the rig is, where it used to be given a half turn.

A `PoseDescriptor` can say how, with a new optional `withTransform(pose, transform)`, which writes the linear part a pose is drawn with inside its rotation. `RECT_POSE_DESCRIPTOR` and `AUTO_POSE_DESCRIPTOR` have it; a node read through a descriptor without it still only turns.

<!-- entry: fix api visual -->
