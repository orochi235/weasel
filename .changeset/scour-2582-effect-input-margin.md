---
"@weasel-js/renderer": minor
---

Effects can declare a local sampling radius while covering their whole output window.

Set `fills: true` alongside `reach` to keep the input margin and cover the full window. Vignette uses the new `u_canvasSize` uniform so a later blur can sample pixels outside the visible frame.

<!-- entry: api fix visual -->
