---
'@weasel-js/svg': patch
---

`parseSvg` reads a `<text font-size="0">` holding sized tspans at a finite size, where a px shift imported as Infinity.

<!-- entry: fix -->
