---
'@weasel-js/core': patch
---

A `derivePose` or `derivePath` runs again when a field it reads of its own node or a dependency, such as the layer, changes. This covers its parent, lock, clip, units, page, and level of detail too.

<!-- entry: fix -->
