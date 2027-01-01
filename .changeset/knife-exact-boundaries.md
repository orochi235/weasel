---
"@weasel-js/core": major
"@weasel-js/geom": major
---

The knife resolves crossings on the drawn curves before cutting, including small loops.

Remove the options argument from `splitPathBySegment` and `splitPathByPolyline` calls, and remove imports of `SplitBySegmentOptions`. The knife checks curves directly and uses no flattening tolerance for this decision.

<!-- entry: breaking fix -->
