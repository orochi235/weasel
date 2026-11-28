---
'@weasel-js/core': patch
---

`isAtom` and `describePresets` count a preset whose `selectionChrome` (or another role) is a class instance as an atom.

<!-- entry: fix -->
