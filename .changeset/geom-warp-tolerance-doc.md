---
"@weasel-js/geom": patch
---

`warpPath`'s `tolerance` says it holds where the warped curve is sampled, so a bend narrower than the samples' spacing can pass unseen.

<!-- entry: fix -->
