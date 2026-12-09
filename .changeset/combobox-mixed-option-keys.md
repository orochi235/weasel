---
'@weasel-js/ui': patch
---

A `ComboBox` whose `options` hold two values that read the same as text (`1` and `'1'`, or one value twice) throws a `RangeError` naming it, as `Select` does, rather than drawing rows React Aria cannot tell apart.

<!-- entry: fix behavior -->
