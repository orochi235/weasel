---
'@weasel-js/routing': minor
'@weasel-js/core': minor
---

`contentBoxOf(el)` measures the box inside an element's border and padding, where a canvas's buffer is stretched and an `<svg>` draws.

It returns a `LayoutBox` like `layoutBoxOf`, which still measures the border box; map points on a canvas through `contentBoxOf`.

<!-- entry: api -->
