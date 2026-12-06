---
'@weasel-js/svg': patch
---

`parseSvg` reads SVG elements written with a prefix bound to the SVG namespace (`<s:svg xmlns:s="http://www.w3.org/2000/svg">`), which it refused at the root and dropped below it.

<!-- entry: fix -->
