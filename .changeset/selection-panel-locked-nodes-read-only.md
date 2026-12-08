---
'@weasel-js/ui-canvas': patch
---

`SelectionPanel` handed a selection that holds locked nodes leaves them out of its edits, and draws its controls read-only when every selected node is locked, rather than throwing on an edit.

<!-- entry: fix -->
