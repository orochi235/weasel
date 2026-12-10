---
'@weasel-js/geom': patch
---

`solveConstraints` moves `held`, `heldHandles`, and `still` points only in a group of constraints that cannot hold without moving them, leaving them in place in groups that share no anchor with it.

<!-- entry: fix -->
