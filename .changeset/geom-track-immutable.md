---
"@weasel-js/geom": major
---

A built track shape is immutable: `ArcTrackShape.arc` and `EllipseTrackShape.ellipse` are frozen and typed read-only, its `lifts` and `corners` are frozen through, and `at` hands out a fresh station at a lift.

Code that wrote to `shape.arc` or `shape.ellipse`, or to a lift's stations, now throws in strict mode; build a new shape from an edited spec instead.

<!-- entry: breaking fix -->
