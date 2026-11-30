---
'@weasel-js/core': patch
---

A class adapter painted with a `toPose` has its methods called on itself, so its private fields and its own caches work.

<!-- entry: fix -->
