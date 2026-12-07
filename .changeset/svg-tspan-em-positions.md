---
'@weasel-js/svg': patch
---

`parseSvg` reads an `em` or `ex` in a `<tspan>`'s own `x`, `y`, `dx` or `dy` at that tspan's font size, including one a `<use>` gives it, and keeps each nested tspan's own size when their lists merge.

<!-- entry: fix visual -->
