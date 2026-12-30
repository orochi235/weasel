---
"@weasel-js/core": patch
"@weasel-js/geom": minor
---

Combined derived outlines keep the filled area of self-crossing parts.

Geometry callers can use `hasCrossingContour` to check whether a path’s flattened fill contours cross themselves.

<!-- entry: fix visual api -->
