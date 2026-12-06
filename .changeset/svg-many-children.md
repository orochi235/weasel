---
'@weasel-js/svg': patch
---

`parseSvg` reads a nested `<svg>` or a stylesheet holding hundreds of thousands of elements or rules, which it refused as nesting too deeply.

<!-- entry: fix -->
