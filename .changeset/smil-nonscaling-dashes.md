---
'@weasel-js/svg': patch
---

`svgClipBinder` keeps a non-scaling stroke's animated `stroke-dasharray` and `stroke-dashoffset` in the stroke's own units, as its static import does, rather than scaling them by the shape's transform.

<!-- entry: fix visual -->
