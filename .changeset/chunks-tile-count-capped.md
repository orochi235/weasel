---
'@weasel-js/renderer': patch
---

A `chunks` tile pattern scatters at most 262144 chunks, however large the tile or small the chunks, so a dense spec on a big tile no longer hangs while its tile is drawn or exported to SVG.

<!-- entry: fix -->
