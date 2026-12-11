---
'@weasel-js/loupe': patch
---

`LoupeModel.pick(p)` picks nothing at a point the lens does not cover, rather than sampling a point the lens would show there if it reached; pick at `sourceAt(p)` to read what is under such a point.

<!-- entry: fix -->
