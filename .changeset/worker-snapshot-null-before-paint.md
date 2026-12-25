---
'@weasel-js/core': patch
---

A worker canvas's `snapshot()` answers `null` until a frame has painted, and after a resize whose paint failed, rather than a blank bitmap

<!-- entry: fix -->
