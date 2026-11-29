---
'@weasel-js/renderer': patch
---

A paint-kind loader that throws before returning a promise counts as a failed load, reported once, instead of throwing out of every lookup of its kind.

<!-- entry: fix -->
