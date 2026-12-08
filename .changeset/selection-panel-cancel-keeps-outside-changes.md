---
'@weasel-js/ui-canvas': patch
---

Canceling a `SelectionPanel` drag puts back the part of the node the drag changed even when something else changed another part meanwhile, such as its label, and keeps that other change; a commit undoes to where the drag began.

<!-- entry: fix -->
