---
'@weasel-js/audio': patch
---

`createScore` now throws a `RangeError` at the call on a gain that is not a finite number or a tonic that is not finite, rather than failing every step once the score plays.

<!-- entry: fix -->
