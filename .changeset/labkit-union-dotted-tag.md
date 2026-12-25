---
'@weasel-js/labkit': patch
---

`f.union` writes a dotted tag as a field of a field, as prefs reads it: `f.union('paint.type', …)` starts at `{ paint: { type } }`.

A variant declaring the tag's field, or a field on its way that is not an `f.object`, throws.

<!-- entry: fix -->
