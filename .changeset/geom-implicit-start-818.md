---
"@weasel-js/geom": major
---

Path distance and boolean operations start implicit subpaths at the path’s origin.

Pass the required final `start` argument to `nearestOnPath` and `forEachSegment`. Use `{ x: 0, y: 0 }` for stored path-local coordinates, or the path’s origin for world coordinates.

<!-- entry: rank=10 breaking fix -->
