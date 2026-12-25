---
'@weasel-js/diagram-formats': minor
---

A turned, skewed, or mirrored plot or sequence embedded on a graph page keeps that turn through export and import: `EmbedBase` gains optional `rotation` and `transform`, a `RectPose`'s own fields about the box's center, which Diagram JSON reads and writes.

They are optional, so older files still read as upright. Shapes and containers still carry no turn, since the diagram data model has none. DOT and Mermaid leave embeds out, as before.

<!-- entry: api data -->
