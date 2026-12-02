---
'@weasel-js/ui': patch
---

A control given an empty `aria-label` or `aria-labelledby` inside a `Field` takes the field's label as its name, rather than ending up with none.

<!-- entry: fix -->
