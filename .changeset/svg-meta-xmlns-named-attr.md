---
'@weasel-js/svg': patch
---

SVG import keeps an attribute of declared namespace metadata whose name begins with `xmlns`, such as `xmlnsVersion`, and leaves out only namespace declarations.

<!-- entry: fix data -->
