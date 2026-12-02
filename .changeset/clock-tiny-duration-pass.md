---
'@weasel-js/clock': patch
---

An endless looping clock with a pass too short to count, such as a `duration` of `Number.MIN_VALUE`, reads a finite `pass` and a `phase` from 0 to 1 instead of an infinite pass.

<!-- entry: fix -->
