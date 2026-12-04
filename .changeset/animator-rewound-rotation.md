---
'@weasel-js/animator': patch
---

A rotation played backward to its start shows its first frame as a unit quaternion, composed with the target's other rotations, rather than added to them component by component.

<!-- entry: rank=-5 fix -->
