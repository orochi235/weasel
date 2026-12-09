---
'@weasel-js/animator': patch
---

`axesOf([])` returns null, as `axesOf({})` does, so `createTarget`, `spring`, and `decay` refuse an empty array as they refuse an empty object.

<!-- entry: rank=-5 fix -->
