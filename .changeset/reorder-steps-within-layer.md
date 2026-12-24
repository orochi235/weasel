---
'@weasel-js/core': patch
'@weasel-js/editing': patch
---

Reordering moves a node among the siblings on its own layer, so each step changes what is drawn

Bring Forward, Send Backward, Bring to Front, and Send to Back leave siblings on other layers in their places. An adapter applying `ops.reorder` reads each child's layer through its `getNode`; one without it reorders the children as one list.

<!-- entry: fix behavior -->
