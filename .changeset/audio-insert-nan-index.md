---
'@weasel-js/audio': patch
---

An insert chain's `add` and `moveTo` throw a `RangeError` on a NaN index, rather than putting the effect first.

<!-- entry: fix -->
