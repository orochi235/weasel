---
'@weasel-js/audio': patch
---

A note or noise whose filter has no `frequency` now throws a `RangeError` at the call, rather than failing when it comes due.

<!-- entry: fix -->
