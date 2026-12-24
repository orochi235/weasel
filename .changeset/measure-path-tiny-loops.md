---
'@weasel-js/geom': patch
---

`measurePath` answers `at` and `nearest` on a loop too small for its flattening tolerance to keep, wherever the loop sits in the path.

<!-- entry: fix -->
