---
'@weasel-js/svg': patch
---

`svgClipBinder` finds an element whose id holds `.transform.`, such as `logo.transform.highlight`. Its opacity, paint, and geometry tracks no longer read as a transform of `logo`.

<!-- entry: fix -->
