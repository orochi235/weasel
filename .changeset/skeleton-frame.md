---
'@weasel-js/animator': major
'@weasel-js/core': major
'@weasel-js/rig': major
---

A rig under a stretched, skewed, or mirrored node is posed exactly as the node is drawn, through a new `Skeleton.frame`.

- `placeSkeleton`, `rigFromNode`, and the skeleton of a `useRigNode` rig leave root binds as the node's data has them, relative to its box, and put the node's place in `frame`. Read where a joint is through `resolveSkeleton` or `jointPositions`, not from a root's `bind`.
- A pose's delta on a root joint acts along the node's axes, so a root turns the right way in a mirrored node and slides along a turned one.
- Code that rebuilds a placed skeleton keeps its frame: `{ ...skeleton, joints }`.

<!-- entry: rank=5 fix api breaking visual -->
