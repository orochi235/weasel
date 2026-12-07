---
'@weasel-js/labkit': patch
---

A camera whose host a transform collapses, as `scale(0)` does at an animation's first frame, reports no host size rather than NaN, and maps no point through it.

<!-- entry: fix -->
