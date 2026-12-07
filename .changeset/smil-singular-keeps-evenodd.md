---
'@weasel-js/svg': patch
---

An `evenodd` shape whose own transform starts singular, such as `scale(0)`, keeps its fill rule once an `animateTransform` grows it, so its holes stay open.

<!-- entry: fix visual -->
