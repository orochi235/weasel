---
'@weasel-js/audio': patch
---

An audio graph still cuts and disposes a replaced or removed def whose `stop` throws, and runs every other release step; the first error is rethrown after.

<!-- entry: fix -->
