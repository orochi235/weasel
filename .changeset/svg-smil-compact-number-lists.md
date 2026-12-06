---
'@weasel-js/svg': patch
---

An imported SMIL animation reads a compact number list like `10-5` as two numbers. This covers `points`, `stroke-dasharray`, and transforms, as the static import reads points.

<!-- entry: fix -->
