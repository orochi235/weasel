---
'@weasel-js/ui': patch
---

A `UnitField`'s steppers are named after its `<label>` as the browser names the input, following a label added, retargeted, or edited later

A label outside the field is referenced by id (one is minted where it has none), so hidden text, image alt text, and word breaks read as they do for the input.

<!-- entry: fix -->
