---
"@weasel-js/path-tools": patch
---

`setFillets` is disabled, and a fillet drag makes no undo step, when every corner would draw as it already does. That includes a corner whose shape is stored at the end of a line closing the path.

<!-- entry: fix -->
