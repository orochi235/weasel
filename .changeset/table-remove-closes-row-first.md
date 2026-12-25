---
'@weasel-js/animator': patch
---

`table.remove(row)` closes the row before stopping it, so its callbacks cannot reopen or free it twice.

A nested `remove` of the row does nothing, and an animation, `target(row)` or `set(row)` from those callbacks throws.

The index is freed exactly once after the stop, even when the table's `set` callback throws, so two later `add`s never share one.

<!-- entry: fix behavior -->
