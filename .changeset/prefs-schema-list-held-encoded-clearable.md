---
'@weasel-js/prefs-kernel': minor
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
---

New `prefListHeld`, `prefIsEncoded`, and `prefIsClearable` exports read what a leaf can hold.

`prefListHeld(leaf, stored)` is the entries a list reads as under its `minItems` and `maxItems`, and `stored` itself where its length is allowed. `prefIsEncoded(leaf)` is true of a leaf that stores what its `encoding` writes, and `prefIsClearable(leaf)` of one that may hold nothing.

<!-- entry: api -->
