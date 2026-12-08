---
'@weasel-js/path-tools': patch
---

Handle snapping offers the same step directions on both sides of the half turn, counting multiples of `angleStep` from 0° round one turn, so a 70° step snaps a handle near 210° from either side.

<!-- entry: fix -->
