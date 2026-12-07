---
'@weasel-js/svg': patch
---

`svgClipBinder` scales a shape with no size when bound, such as an `r="0"` circle, as the import scaled the rest.

<!-- entry: fix visual -->
