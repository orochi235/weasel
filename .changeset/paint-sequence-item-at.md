---
'@weasel-js/paint': minor
---

`sequenceItemAt(items, index)` reads one item of a color sequence lazily, so an endless one ends, and answers `undefined` for a negative or fractional index or one past the end, as a palette ref's `index` is read.

<!-- entry: api -->
