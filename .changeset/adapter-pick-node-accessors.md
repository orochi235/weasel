---
'@weasel-js/core': patch
---

Picking over a bare adapter reads `hidden` and `locked` through the adapter's own node objects, so a node class's getters are honored, and keeps each node's memoized shape between picks.

<!-- entry: fix -->
