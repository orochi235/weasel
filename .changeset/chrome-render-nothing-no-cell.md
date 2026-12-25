---
'@weasel-js/labkit': patch
---

A chrome contribution whose `render` draws nothing takes no cell, group, spacer, overlay or bar in any trial or lab region.

That covers a `render` returning `null`, `undefined`, `true`, `false`, `''`, or an array of only those, in the title bar, toolbar, palette, viewport, sidebar and status regions. A group keeps its place while one member draws nothing.

<!-- entry: fix visual -->
