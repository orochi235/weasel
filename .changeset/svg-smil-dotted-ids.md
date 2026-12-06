---
'@weasel-js/svg': patch
---

`svgClipBinder` finds an element whose id holds `.transform.`, such as `logo.transform.highlight`, for its opacity, paint, and geometry tracks, rather than reading the name as a transform of `logo`.

<!-- entry: fix -->
