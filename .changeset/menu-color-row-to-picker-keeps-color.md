---
"@weasel-js/menu": patch
---

A color row redrawn as the picker that edits it keeps the color set while the menu is open

`colorValue` reads it on the picker's color row, and `setColor` through the captured color row writes through the picker's `set`, as already happened from a picker back to a color row.

<!-- entry: fix -->
