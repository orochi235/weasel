---
'@weasel-js/core': patch
---

`changesSince` and `childrenVersion` reach a node deriving from a container when anything at any depth under that container changes, not only its direct children, so a derivation reading through `DerivedDep.children` is redrawn.

<!-- entry: fix perf -->
