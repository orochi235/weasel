---
"@weasel-js/core": major
---

Resize constraints receive the synthesized box and return changes to its position and size.

Remove type arguments from `BoundsConstraint`, `ResizeGestureContext`, `ResizeProposed`, and `ResizeMoveResult`. Use the proposed frame for reads and return the four bounds fields to resize it.

<!-- entry: rank=10 breaking fix -->
