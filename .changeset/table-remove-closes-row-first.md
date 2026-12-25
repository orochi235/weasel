---
'@weasel-js/animator': patch
---

`table.remove(row)` closes the row before stopping it: a nested `remove` of it does nothing, and an animation, `target(row)` or `set(row)` from its callbacks throws.

The index is freed exactly once after the stop, even when the table's `set` callback throws, so two later `add`s never share one.

<!-- entry: fix behavior -->
