---
'@weasel-js/core': patch
---

A path edit extension's `dependents(id)` lists only the nodes whose `dependsOn` leads back to `id`, no longer their children or what derives from `id`'s own children.

<!-- entry: fix -->
