---
'@weasel-js/theme': patch
---

`fromDtcg` throws on a `com.weasel.tints` extension that is not a color list (items that are CSS strings, refs, or literals; a `{ ramp }`; or a `{ generate: { count } }`), instead of loading a theme whose tints answer `undefined`.

<!-- entry: fix -->
