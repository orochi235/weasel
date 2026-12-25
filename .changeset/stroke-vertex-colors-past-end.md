---
'@weasel-js/renderer': patch
'@weasel-js/paint': patch
---

A stroke's per-anchor colors that run out, or hold a value that is not a number, leave those anchors in the plain stroke paint

On outlined text, each glyph reads `vertexColors` from its own first anchor, so a glyph with more anchors than the array covers takes the plain paint past its end rather than drawing garbage.

<!-- entry: fix visual -->
