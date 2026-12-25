---
'@weasel-js/react': patch
---

`claimAttribute` treats `INERT` and `inert` on an HTML element as one attribute, so releasing one spelling's claim leaves the other's in place.

<!-- entry: fix -->
