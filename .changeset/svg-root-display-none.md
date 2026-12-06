---
'@weasel-js/svg': patch
---

`parseSvg` draws nothing from a document whose outermost `<svg>` has `display: none`, and marks its content hidden under `keepHidden`.

<!-- entry: fix -->
