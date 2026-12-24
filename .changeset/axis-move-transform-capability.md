---
"@weasel-js/core": minor
"@weasel-js/kernel3d": minor
---

A mode that does not allow `selection.transform` hides kernel3d's axis handles and stops a drag on one. Core gains the chrome id `selection.axis-handles`, which a `chromeVisibility` rule can override, and `isVisibleFrom(data)`, which reads a view's chrome visibility from a layer's data.

<!-- entry: fix api -->
