---
"@weasel-js/core": major
---

`PointSnap.trail` takes the id of the view the pointer is in as its third argument, before `origin`. A tool of your own that calls it passes the `pointer` dep's `viewId`, or `null` for the surface's own view.

<!-- entry: fix api -->
