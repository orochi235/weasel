---
'@weasel-js/animator': patch
---

Skinning and the weight edits read only a skin's own joints, never inherited ones. `skinPath`, `jointShares`, `setJointWeights`, and `dropSkinJoints` now agree on which joints a skin weighs.

<!-- entry: fix -->
