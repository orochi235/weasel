---
'@weasel-js/renderer': patch
---

An inner or outer stroke on outlined text under a stretched view ends where its length trim says and takes its per-anchor widths as a centered one does, so changing the alignment only moves the stroke across the glyph's edge.

<!-- entry: fix visual -->
