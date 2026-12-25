---
"@weasel-js/core": minor
---

A path-edit extension's marks can read the stroke the node paints: `PathEditMarksCtx.drawnPath`, in the same world space as `path` and following in-flight previews. It differs from `path` only on a node shown through a representation, such as a spiro, whose edit path is its control points, and it is worked out only when read.

`createPathEditingOverlayLayer` takes an optional `getDrawnPose` to answer it.

<!-- entry: new api -->
