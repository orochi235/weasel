---
'@weasel-js/ui': patch
---

A validity message set on a required `UnitField`'s input through its `ref` stays in place while typing and after a commit

The field's own missing-value message shows only while the caller has set none.

<!-- entry: fix -->
