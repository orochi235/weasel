---
'@weasel-js/svg': patch
---

`exportRegionSvg` keeps a node whose copy, drawn by a container above it, lands in the region though the node itself does not, so the copy is written.

<!-- entry: fix visual -->
