---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

A selected constraint whose list an undo or another edit changed is no longer selected, so Delete cannot remove a different constraint

`PathEditExtension` takes an optional `markIdentity(node, index)`, kept on the selected `PathEditMark` as `identity`; the edit dep's `selectedMark` and the overlay drop a mark once its owner answers otherwise for its index. The constraints extension answers the constraint itself.

<!-- entry: fix api -->
