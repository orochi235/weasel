---
'@weasel-js/core': patch
---

While a journal is open, `scene.history.undoDepth()`, `redoDepth()` and `entries()` count the journal's entries, the ones `undo()` and `redo()` step and `canUndo()` answers for.

<!-- entry: fix behavior -->
