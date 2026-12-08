---
'@weasel-js/ui': patch
---

A `Select` whose native form control is changed, as browser autofill does, reports the option's own key to `onSelectionChange`, a number where the option's value is one, and shows that option.

<!-- entry: fix -->
