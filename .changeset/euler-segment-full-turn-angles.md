---
'@weasel-js/geom': patch
---

`fitEulerSegment` meets end angles up to a half turn from the chord, so a spiro curve can turn nearly all the way round between two points rather than having its tangents pulled in past 171 degrees.

<!-- entry: fix visual -->
