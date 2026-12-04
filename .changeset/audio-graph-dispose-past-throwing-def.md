---
'@weasel-js/audio': patch
---

`AudioGraph.dispose` now releases every def, disconnects from the destination, and wakes `settled()` even when one def's `stop` or `dispose` throws; the first error is rethrown after.

<!-- entry: fix -->
