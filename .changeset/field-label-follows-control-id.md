---
'@weasel-js/ui': minor
---

A click on a `Field`'s label focuses its control when the control has an `id` of its own, as `<Input id="name" />` does.

`FieldSemantics` takes an optional `claim(id)`, which `useFieldControl` calls with the id a control carries in place of the field's, or `null` when the label should point at nothing, and whose returned function withdraws that claim. A component drawing its own label through `FieldScope` can pass one to keep its label's `htmlFor` on the control.

<!-- entry: fix api -->
