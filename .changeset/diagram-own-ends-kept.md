---
"@weasel-js/diagram": minor
---

A theme change keeps the end markers and trim a connector's data sets, `null` included, where they match the old theme's.

A connector's trait lists them in `ownLine`, with its width and dash, so `LineField` gains `'markerStart'`, `'markerEnd'`, and `'trim'`. In a document saved without them, ends still move to the new theme's where they match the old one's.

<!-- entry: fix data api -->
