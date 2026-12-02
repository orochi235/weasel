---
'@weasel-js/clock': patch
---

An endless clock with a pass too short to count, such as a `duration` of `Number.MIN_VALUE`, reads a finite `pass`.

Its `phase` stays between 0 and 1.

<!-- entry: fix -->
