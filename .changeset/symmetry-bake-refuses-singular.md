---
'@weasel-js/symmetry': patch
---

`bakeSymmetry` throws and changes nothing when a node in the group would land in a singular frame once the group is replaced, rather than baking with that node moved.

<!-- entry: fix -->
