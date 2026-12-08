---
'@weasel-js/editing': patch
---

A shape-following selection outline (`outline: { follow: 'shape' }`) stays fast while many stroked paths are dragged or nudged: each outline moves with its path instead of being traced again.

<!-- entry: rank=10 perf -->
