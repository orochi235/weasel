---
'@weasel-js/path-tools': patch
---

The path-edit curvature comb uses its default tooth length when its options pass `scale` as undefined or as a value that is not a finite number.

<!-- entry: fix -->
