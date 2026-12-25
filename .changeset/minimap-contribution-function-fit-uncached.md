---
'@weasel-js/minimap': patch
---

A minimap contribution whose `fit` is a function asks it on every redraw, so a fit reading state the scene does not hold, such as the current selection, follows it.

<!-- entry: fix -->
