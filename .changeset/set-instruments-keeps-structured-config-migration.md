---
'@weasel-js/labkit': patch
'@weasel-js/storage': minor
---

`setInstruments` keeps a replaced instrument's config migration that changes only a `Map`, a `Set`, or another value JSON writes as `{}`.

`@weasel-js/storage` exports `cloneEqualNow(a, b)`, `cloneEqual` without waiting: false where it would have to read a `Blob`'s bytes to tell.

<!-- entry: fix api -->
