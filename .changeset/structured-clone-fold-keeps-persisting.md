---
'@weasel-js/labkit': patch
'@weasel-js/storage': minor
---

A lab folded from an older IndexedDB document keeps persisting when a trial's state holds a cycle or a `Map`.

`@weasel-js/storage` exports `cloneEqual(a, b)`, which resolves whether `b` is what a structured clone of `a` could read back as.

<!-- entry: fix api -->
