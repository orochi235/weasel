---
'@weasel-js/path-tools': patch
---

The path-edit curvature comb draws its default tooth count for a `samplesPerSegment` that is not a finite number, and at most 256 teeth per segment.

<!-- entry: fix -->
