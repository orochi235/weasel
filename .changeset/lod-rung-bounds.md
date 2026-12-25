---
"@weasel-js/core": minor
---

A node shown at a coarser level-of-detail rung is no longer pruned from the frame when that rung paints past its full paint

The render index held a node by its full paint's bounds, while the walk could draw it as a rung whose paint reaches further (a badge, a summary), so that paint went missing near the view's edge. The index now holds a node by the union of what every rung it can show paints.

This adds API: `Rung.bounds(node, pose, ctx)` declares where a rung with its own `paint` draws, as a painter's `bounds` does. A rung with a `paint` and no `bounds` holds the node unbounded, so it is never pruned. `PaintBoundsFn`'s ctx gains `rung`. A custom `paintBounds` must answer for what `drawOne` paints at `ctx.rung`. `defaultPaintBounds` answers each built-in rung, and `strokeReachAt` is exported for writing a rung's bounds.

<!-- entry: fix api -->
