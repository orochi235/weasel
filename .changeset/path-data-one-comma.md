---
'@weasel-js/geom': patch
---

`pathFromD` ends the path at a doubled comma, a comma before a command's first number, or a comma with no number after it, as SVG does.

<!-- entry: fix -->
