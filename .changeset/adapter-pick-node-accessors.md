---
'@weasel-js/core': patch
---

Picking over a bare adapter reads `hidden` and `locked` through a node class's own getters. It also keeps each node's memoized shape between picks.

<!-- entry: fix -->
