---
'@weasel-js/ui': patch
---

Badges on `chamfered-rect`, `rounded-rect`, `polygon`, `ribbon` and `powerline` bases pad far enough to keep their content inside the outline

A large chamfer, a pill's rounded ends, a pinch, a deep ribbon notch, a tall powerline socket or a polygon that cuts into the box now grows the padding where the content would cross the edge. Content that already clears keeps today's padding.

<!-- entry: fix visual -->
