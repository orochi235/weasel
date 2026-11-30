---
'@weasel-js/core': patch
---

A reach tree recomputes a node moved to a shallower parent once per update, after its children, rather than also at the depth it left.

<!-- entry: fix perf -->
