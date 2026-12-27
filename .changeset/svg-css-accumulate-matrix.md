---
'@weasel-js/svg': patch
---

`animation-composition: accumulate` in a parsed SVG sums `matrix()` transforms by their parts. Transform lists whose functions differ are summed so too, from where they differ.

<!-- entry: fix visual -->
