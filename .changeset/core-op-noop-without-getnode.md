---
'@weasel-js/core': patch
---

`setHidden`, `setLocked`, `setData`, `setLayer`, `setDependsOn` and `setLayout` ops applied through an adapter with no `getNode` report a no-op when `from` equals `to`, as `setText` and `setPose` already did.

<!-- entry: fix -->
