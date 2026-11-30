---
'@weasel-js/svg': patch
---

The SVG import ignores a length attribute with text after its number, such as `width="10px garbage"`, and warns, rather than reading the number.

<!-- entry: fix data -->
