---
'@weasel-js/core': patch
---

A worker animation played after a `pause()` queued for the same frame starts paused, as it would on separate frames

The same holds for `setTimeScale` and the by-key calls queued ahead of a `play`.

<!-- entry: fix -->
