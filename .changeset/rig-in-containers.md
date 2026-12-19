---
'@weasel-js/core': major
'@weasel-js/rig': major
---

A rig poses its nodes where they are drawn when they, or the rig node, are inside a container. `useRigNode`, `bindRig`, and the bone and weight tools read every node in the scene's space and store it in its container's frame, under whatever composition the scene has.

- Store a rig's nodes as any scene does: relative to the rig node by default. World poses stored there to suit a rig need `IDENTITY_POSE_COMPOSITION`, or converting.
- A custom `apply` gets `rest` and answers a pose in the scene's space, and a custom `restPath` gets its node with `pose` in that space. Neither changes for a node in no container.
- A hand-written `RigScene` or `RigNodeSource` also needs `composition` and `childrenOf`, and `parent` on the nodes `get` answers. `placedRig` takes a `Scene`.

<!-- entry: fix breaking -->
