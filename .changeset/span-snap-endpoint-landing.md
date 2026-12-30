---
'@weasel-js/core': major
---

`SpanSnap.landingAt` preserves each endpoint’s exact host landing when both snap to the same point.

Replace `landingAt(point)` with `landingAt('start', point)` or `landingAt('end', point)` depending on which endpoint you are querying.

<!-- entry: breaking fix -->
