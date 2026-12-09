---
'@weasel-js/core': patch
---

`gateLayer` wraps a class-based layer whose `deps`, `hitTest`, or pointer callbacks read `this`, calling each on the layer itself.

<!-- entry: fix -->
