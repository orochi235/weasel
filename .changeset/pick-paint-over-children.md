---
'@weasel-js/core': minor
'@weasel-js/renderer': minor
---

A pick hits a container by what it paints over its children, as a group's label is, and ranks it above them there

`pickWalk` asks its source what a node paints over its children (`PickSource.overOf`), as one or more world regions. Landing on any of them hits the node, outside its own box too, and between two of them its children are on top. A source given a `lod` reads them from the view's record, `LodState.paintedOver` and `LodState.overPaints`, which the scene walk fills; `overPaints` leaves out the kit's own `data.label`, which the pick index boxes from the scene. `topmostOf` still prefers a child to its own container, so a plain click on a label over a child selects as it did.

A `PickQuery` that judges a node as a whole, as an enclosing lasso does, sets `wholeNode`, and paint over the children is then no hit by itself. One that reads poses through a descriptor of its own answers `ofPaint()`, the same question asked of a world path. `commandsBox(commands)` in `@weasel-js/renderer` answers the box draw commands can paint.

<!-- entry: fix api -->
