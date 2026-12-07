---
'@weasel-js/labkit': patch
---

A trial's undo and redo copy its state through the instrument's `serialize` and `deserialize` where it has them, so a class-instance state comes back with its methods.

<!-- entry: fix -->
