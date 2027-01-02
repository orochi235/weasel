---
"@weasel-js/core": major
---

A 2D level-of-detail walk requires the view when it picks a rung.

Pass the drawing view to `pick`. Walks constructed with `pixelsPerUnitAt` supply their own scale and take only the node and pose.

`LodWalkArgs` names what `createLodWalk` takes, and `ViewlessLodWalk` the walk that needs no view.

<!-- entry: rank=0 breaking fix -->
