---
'@weasel-js/editor': minor
---

`useHoldContentUnderChrome(ref, setView, rows)` keeps the canvas content still on screen while a strip of chrome above the workspace grows or shrinks.

It pans the view by the strip's change in height whenever `rows`, a string naming what the strip holds, changes. A height change with no row change, such as a row wrapping as the window narrows, pans nothing.

<!-- entry: api -->
