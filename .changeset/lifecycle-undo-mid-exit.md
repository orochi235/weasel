---
'@weasel-js/core': patch
---

Undoing a delete while `animateLifecycle` is still showing the node leave keeps the node, its children, and its dependents.

<!-- entry: fix -->
