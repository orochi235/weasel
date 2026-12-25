---
'@weasel-js/ui': patch
---

`octant-spline`, `octant-bspline` and `quatrefoil` badges stay symmetric at any `samples` and `rotation`

Each sweeps from its rotated axis with a sample count rounded up to a multiple of 8 (4 in `quadrant` mode), so matching tips and lobes come out equal.

<!-- entry: fix visual -->
