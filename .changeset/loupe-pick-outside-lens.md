---
'@weasel-js/loupe': patch
---

`LoupeModel.pick(p)` picks nothing at a point outside the lens's box, rather than sampling a point the lens would show there if it reached.

<!-- entry: fix -->
