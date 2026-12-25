---
'@weasel-js/menu': patch
---

A number edited while the menu is open stays within the bounds of its row when a redraw narrows them

The row's `set` is not called by the redraw; a later `setNumber` of the clamped value reaches it.

<!-- entry: fix -->
