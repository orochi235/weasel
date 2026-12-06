---
'@weasel-js/svg': patch
---

SVG import drops an unknown `text-transform`, such as `upper-case`, so a lower-ranked transform stands, and reads the case out of `full-width uppercase`.

<!-- entry: fix -->
