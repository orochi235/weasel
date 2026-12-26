---
'@weasel-js/core': patch
'@weasel-js/editing': patch
---

A move, resize, rotate, or insert released after a node it would write was locked changes nothing and reports `onRunEnd(false)`.

<!-- entry: fix -->
