---
'@weasel-js/editing': patch
---

Dragging many stroked paths under `outline: { follow: 'shape' }` stays fast: each outline moves with its path rather than being traced again.

<!-- entry: rank=10 perf -->
