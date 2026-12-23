---
'@weasel-js/editing': patch
---

Pasting again places the copy as it was taken, one step further on than the last paste that made something, so a container's local coordinates, a declined paste, an edit to the pasted nodes, or a node a paste left out no longer shift or shrink the next paste.

This holds for the in-memory Paste and for Cmd+V of a weasel copy. A paste with no point after one with a point lands one step on from that point.

<!-- entry: fix -->
