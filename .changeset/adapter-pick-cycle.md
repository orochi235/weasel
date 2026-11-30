---
'@weasel-js/core': patch
---

Picking over a bare adapter whose `getChildren` reports a cycle takes each node once instead of overflowing the stack.

<!-- entry: fix -->
