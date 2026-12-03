---
'@weasel-js/audio': patch
---

A score mood with an axis missing or not a number now throws a `RangeError` where it is given, rather than leaving the score silent and erroring on every step.

<!-- entry: fix -->
