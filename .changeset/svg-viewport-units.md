---
'@weasel-js/svg': patch
---

A geometry length in `vw`, `vh`, `vmin`, or `vmax` now resolves against the viewport the document's media queries read, rather than being read as its bare number; on the root's own `width` or `height` it gives no viewport, as a percentage does.

<!-- entry: fix -->
