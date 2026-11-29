---
'@weasel-js/renderer': patch
---

A pattern tile with a `NaN` or infinite field draws the same after its texture is evicted and rebuilt, and no longer shares a texture with a spec holding `null` there.

<!-- entry: fix visual -->
