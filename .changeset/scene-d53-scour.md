---
'@weasel-js/core': patch
---

Peer replay refuses a move when the node is under a different parent, and consecutive reparenting edits retain their individual undo steps.

<!-- entry: fix -->
