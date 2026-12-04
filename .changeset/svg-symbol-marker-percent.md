---
'@weasel-js/svg': patch
---

A percentage length inside a `<symbol>` or `<marker>` now resolves against that element's own viewBox, or a marker's `markerWidth` and `markerHeight`, rather than the outer `<svg>`'s viewport.

<!-- entry: fix -->
