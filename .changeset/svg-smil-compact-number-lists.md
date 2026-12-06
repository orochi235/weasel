---
'@weasel-js/svg': patch
---

An imported SMIL animation of `points`, `stroke-dasharray`, or a transform reads a compact list like `10-5` as two numbers, as the static import reads a polygon's points.

<!-- entry: fix -->
