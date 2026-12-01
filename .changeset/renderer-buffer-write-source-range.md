---
'@weasel-js/renderer': patch
---

A GPU device's `writeBuffer` throws a `RangeError` for a source range running past the end of a typed-array view, rather than dropping the write.

<!-- entry: fix -->
