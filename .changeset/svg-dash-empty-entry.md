---
'@weasel-js/svg': patch
---

SVG import drops a `stroke-dasharray` with an empty entry, such as `8,,3`, so a lower-ranked dash pattern stands.

<!-- entry: fix -->
