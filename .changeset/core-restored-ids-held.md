---
'@weasel-js/core': patch
'@weasel-js/history': patch
---

After `restoreHistory`, a scene does not mint a restored node's id while the history can still bring that node back. That covers an undo, a redo, and a kept branch.

<!-- entry: fix -->
