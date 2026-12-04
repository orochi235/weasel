---
'@weasel-js/editing': patch
---

A resize committed through `createResizeAction({ commit })` clears what Transform Again would repeat, so it no longer repeats the transform before the resize.

<!-- entry: rank=-5 fix -->
