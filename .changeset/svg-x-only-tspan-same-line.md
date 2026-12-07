---
'@weasel-js/svg': patch
---

SVG import keeps a `<tspan>` that only resets its `x` after a raised or lowered one on the same line, rather than breaking a line before it.

<!-- entry: fix -->
