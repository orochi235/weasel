---
'@weasel-js/svg': patch
---

`svgClipBinder` scales a shape that has no size when bound, such as an `r="0"` circle, as the import scaled the rest of its drafts, so an animation growing it reaches the size the others are drawn at.

<!-- entry: fix visual -->
