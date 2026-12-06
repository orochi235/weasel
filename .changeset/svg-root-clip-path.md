---
'@weasel-js/svg': patch
---

`parseSvg` clips a document's content by a `clip-path` on its outermost `<svg>`, as it does one on a `<g>`.

<!-- entry: fix visual -->
