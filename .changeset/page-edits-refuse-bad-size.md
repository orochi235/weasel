---
'@weasel-js/core': patch
---

Page edits (`setPages`, `resizePage`, `addPage`, and the rest) and `createPageRun` throw on a page whose size is not a finite number of 0 or more, writing nothing.

<!-- entry: fix -->
