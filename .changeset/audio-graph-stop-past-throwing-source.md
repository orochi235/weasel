---
'@weasel-js/audio': patch
---

An audio graph's `stop` now stops every source and wakes `settled()` even when one source's `stop` throws; the first error is rethrown after.

<!-- entry: fix -->
