---
'@weasel-js/svg': patch
---

`parseSvg` keeps declared namespace metadata on a `<use>` and a nested `<svg>`, on a group holding what they draw, so it is written back out.

<!-- entry: fix data -->
