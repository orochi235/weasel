---
'@weasel-js/svg': patch
---

A SMIL path morph between arcs whose flags differ writes each flag as 0 or 1 at every frame, set wherever either end sets it, as browsers draw it, rather than a fraction that makes the path invalid.

<!-- entry: fix visual -->
