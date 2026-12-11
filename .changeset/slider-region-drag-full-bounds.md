---
'@weasel-js/ui': patch
---

A `Slider` region drag calls each moved thumb's `bounds` function with the whole thumb list, the two moved thumbs at their new values, and that thumb's own index, as a thumb drag does, so a bound keyed to a thumb's index holds during a region drag.

<!-- entry: fix -->
