---
'@weasel-js/storage': patch
---

A record cache no longer reads a record back from storage again after a failed read-back that a later one already answered.

<!-- entry: fix -->
