---
"@weasel-js/core": patch
---

Undoing an insert op leaves every node it did not add untouched, with its selection, overrides, and lock.

The undo throws, changing nothing, while a node added since sits inside what it inserted.

<!-- entry: fix -->
