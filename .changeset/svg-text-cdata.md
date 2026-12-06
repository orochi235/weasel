---
'@weasel-js/svg': patch
---

`parseSvg` reads CDATA inside a `<text>` or a `<tspan>` holding other tspans as text, where it used to drop it.

<!-- entry: fix -->
