---
'@weasel-js/core': patch
---

A worker animation played between a `pause()` and a `resume()` queued for the same frame starts with the worker's animator paused, as it would on separate frames; the same holds for `setTimeScale` and the by-key calls

<!-- entry: fix -->
