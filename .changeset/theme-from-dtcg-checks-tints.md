---
'@weasel-js/theme': patch
---

`fromDtcg` throws on a `com.weasel.tints` extension that is not a color list. It accepts items that are CSS strings, refs, or literals; a `{ ramp }`; or a `{ generate: { count } }`.

<!-- entry: fix -->
