---
'@weasel-js/editor': patch
---

`writeSession` with an `undefined` document removes its dependents too and writes none of them, so an undo stack no longer outlives the draft it belonged to.

<!-- entry: fix -->
