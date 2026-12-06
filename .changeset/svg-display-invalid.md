---
'@weasel-js/svg': patch
---

SVG import drops an unknown `display` value, so an element a lower-ranked `display: none` hides stays hidden.

<!-- entry: fix -->
