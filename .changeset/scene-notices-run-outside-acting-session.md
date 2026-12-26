---
'@weasel-js/core': patch
---

A listener that edits the scene while hearing an editing session's edit or undo records the scene's own selection, not that session's, so undoing it restores the right one.

<!-- entry: fix -->
