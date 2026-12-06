---
'@weasel-js/svg': patch
---

`parseSvg` reads a `<tspan>`'s `data-weasel-lines` count above 10,000 as one line, with a warning.

<!-- entry: fix behavior -->
