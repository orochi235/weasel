---
'@weasel-js/diagram-elk': patch
---

An ELK plan's `routes` end on the ports it names, at the box each node is left at, so applying the plan draws the same line and an orthogonal route stays orthogonal.

This holds for a node whose move is under `tolerance` and for a node with a `margin`.

<!-- entry: fix visual -->
