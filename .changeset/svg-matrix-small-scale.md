---
'@weasel-js/svg': patch
---

SVG export keeps a small scale in a written `matrix(...)` to six significant digits, so artwork drawn in huge coordinates under a tiny scale no longer collapses to nothing.

<!-- entry: fix data -->
