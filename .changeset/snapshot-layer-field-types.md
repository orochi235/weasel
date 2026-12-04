---
'@weasel-js/core': patch
---

Loading a snapshot whose layer has a field of the wrong type, such as a `name` that is a number or a `visible` that is a string, throws `SnapshotShapeError` naming the layer and field.

<!-- entry: fix data -->
