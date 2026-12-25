---
'@weasel-js/ui': patch
---

A `CustomLayer` whose state may be null can preview, commit, and cancel to null during a drag

A gesture's `onMove`, `onCommit` and `onCancel` returning null now reach the layer's callbacks, and Escape and a context menu put back the same state.

<!-- entry: fix -->
