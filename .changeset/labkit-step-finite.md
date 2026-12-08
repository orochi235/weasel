---
'@weasel-js/labkit': patch
---

`f.number().step()` and `f.curve().step()` throw on a step that is not a finite number above 0, which would otherwise write `NaN` on an edit.

<!-- entry: fix -->
