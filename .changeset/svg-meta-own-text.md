---
'@weasel-js/svg': patch
---

SVG import reads a declared namespace metadata element's text from that element alone, keeping text that is only whitespace and taking none from a child in an undeclared namespace.

<!-- entry: fix data -->
