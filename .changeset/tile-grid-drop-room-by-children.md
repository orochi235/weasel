---
'@weasel-js/guides': patch
---

A `tileGrid` counts room for a drop by its children, not its occupied cells: a full grid whose children share a cell refuses a drop from outside up front, and a growing grid offers the swap a resident and a newcomer make together.

<!-- entry: fix -->
