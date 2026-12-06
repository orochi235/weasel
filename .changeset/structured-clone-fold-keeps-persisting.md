---
'@weasel-js/labkit': patch
'@weasel-js/storage': minor
---

A lab folded from an older single document on IndexedDB keeps persisting when a trial's state holds a cycle, a `Map`, or another structured-clone value JSON cannot write.

`@weasel-js/storage` exports `cloneEqual(a, b)`, which resolves whether `b` is what a structured clone of `a` could read back as.

<!-- entry: fix api -->
