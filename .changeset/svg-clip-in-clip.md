---
'@weasel-js/svg': patch
---

SVG import cuts a `<clipPath>` to the clip named by a `clip-path` set on it or on its shape, as SVG does, and gives clips that name each other no clip area.

<!-- entry: fix visual -->
