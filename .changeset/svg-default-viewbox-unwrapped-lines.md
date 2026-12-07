---
'@weasel-js/svg': patch
---

The automatic `viewBox` of SVG export takes in live text lines that run past a narrow box even without a `textLayout`, measuring them with whatever faces have loaded.

<!-- entry: fix -->
