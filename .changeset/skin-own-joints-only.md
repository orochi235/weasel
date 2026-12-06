---
'@weasel-js/animator': patch
---

`skinPath`, `jointShares`, `setJointWeights`, and `dropSkinJoints` all read only a skin's own joints, so a weight record that inherits a key no longer throws, shifts the blend, or disagrees between the pose and the weight editor.

<!-- entry: fix -->
