---
'@weasel-js/svg': patch
---

SVG import keeps a `calc()` opacity, miter limit, or font weight in its place in the cascade, rather than letting a lower-ranked value win.

<!-- entry: fix -->
