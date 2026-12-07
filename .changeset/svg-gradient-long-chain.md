---
'@weasel-js/svg': patch
---

`parseSvg` follows a gradient template chain of any length rather than throwing `RangeError` on one longer than the call stack.

<!-- entry: fix -->
