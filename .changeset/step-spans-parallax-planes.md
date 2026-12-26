---
'@weasel-js/core': major
'@weasel-js/editing': major
'@weasel-js/measure': major
---

A nudge, Transform Again, or a duplicate of a selection spanning parallax layers keeps the nodes' spacing on screen, as a drag does

The step is measured in the leading node's plane, and each node on another plane takes it carried into its own. An action that calls `moveNodes`, `moveNodesOps`, `moveEachOps` or `duplicateSelection` gets this where it declares `view`; `MOVE_NODES_REQUIRES` now lists it.

<!-- entry: fix -->
