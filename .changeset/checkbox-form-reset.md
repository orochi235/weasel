---
'@weasel-js/ui': patch
---

A `Checkbox` follows its form's reset as `Switch` does: back to `defaultSelected` when uncontrolled, and reported through `onChange` when controlled.

A controlled or held box keeps drawing `isSelected` if the reset is declined or refused, and keeps its mixed mark.

<!-- entry: fix -->
