---
'@weasel-js/core': patch
---

Value ops (`setPose`, `setData`, `setText`, `setPath`, `setLayer`, `setHidden`, `setLocked`, `setDependsOn`, `setLayout`, `setSelection`) invert to what the node or selection held when they applied, read through `getNode` or `getSelection`, rather than a stale stated `from`.

<!-- entry: fix -->
