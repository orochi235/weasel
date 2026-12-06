---
'@weasel-js/svg': patch
---

SVG import drops an unknown `font-style`, such as `itallic`, so a lower-ranked style stands, and reads `oblique` with an angle as italic.

<!-- entry: fix -->
