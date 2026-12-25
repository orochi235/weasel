---
"@weasel-js/path-tools": patch
---

Broken constraint links that mark the same anchor or segment of a node each draw their mark in a place of its own, rather than one on top of another.

`constraintLinkMarks` takes an optional `MarkOccupancy` (made by `createMarkOccupancy`) to share places across calls of one draw, and `BrokenConstraintLink` gains `anchorCounts`, how many of its points each node holds.

<!-- entry: fix visual -->
