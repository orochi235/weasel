---
'@weasel-js/editing': patch
---

Undoing a `commitBooleanPieces` commit restores the selection from just before the commit, not the one its operands were read from.

<!-- entry: fix -->
