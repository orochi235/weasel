---
'@weasel-js/renderer': patch
---

A GPU device's `writeBuffer` throws a `RangeError` for a source range past the end of its typed-array view.

<!-- entry: fix -->
