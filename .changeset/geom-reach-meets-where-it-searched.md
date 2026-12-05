---
'@weasel-js/geom': patch
---

`reachToMeet` puts the end exactly where its search met the stroke, on the same curve it searched, rather than on a curve redrawn for that length, which on a wide arc fell short of the stroke or past it. It now meets the end's own last segment where the extension curls back across it, reads a nearly straight `'curvature'` end as straight with no `maxDistance`, as it does with one, and measures its touching threshold from the path's origin, so a stroke just ahead of an end far from zero is no longer skipped.

<!-- entry: fix -->
