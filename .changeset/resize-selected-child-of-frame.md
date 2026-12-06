---
'@weasel-js/editing': patch
---

Resizing a selection that holds a frame and a node inside it scales that node with the selection's box, rather than holding it in place like the frame's unselected contents.

<!-- entry: fix -->
