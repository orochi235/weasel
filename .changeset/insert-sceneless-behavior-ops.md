---
'@weasel-js/editing': patch
---

An insert on a canvas with no scene hands a behavior's ops to `applyOps`, and warns when there is no `applyOps` to take them.

<!-- entry: fix -->
