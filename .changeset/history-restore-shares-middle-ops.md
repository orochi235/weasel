---
'@weasel-js/history': patch
---

A restored entry now keeps every op its two halves shared, not only a shared prefix and suffix, so a failed undo or redo after a restore no longer applies such an op twice.

<!-- entry: fix -->
