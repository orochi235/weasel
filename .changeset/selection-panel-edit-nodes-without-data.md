---
'@weasel-js/ui-canvas': patch
---

`SelectionPanel` saves an edit to a nested data field, such as `data.style.opacity`, on a node that holds no data yet, creating the objects the path names.

<!-- entry: fix -->
