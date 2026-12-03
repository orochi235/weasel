---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
---

An inner- or outer-aligned stroke on a path other than a rect meets its marker heads on the canvas with no gap, as `strokeToPath` draws it.

`alignedRibbonStroke` is exported: the centered, doubled stroke such a stroke is cut from, with its markers kept at the stroke's own size.

<!-- entry: fix visual api -->
