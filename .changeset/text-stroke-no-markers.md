---
"@weasel-js/text": patch
"@weasel-js/pdf": patch
---

Text ignores a stroke's markers everywhere, its bounds included.

`ResolvedRun.stroke` no longer has the types `markerStart`, `markerMid`, and `markerEnd`, and is absent for a stroke with no paint. Code reading a head off a resolved run's stroke reads it from the authored `StyledRun.stroke`.

<!-- entry: fix -->
