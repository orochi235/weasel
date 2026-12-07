---
'@weasel-js/labkit': patch
---

Replacing a canvas stack's layers array repaints only the layers whose `render` changed or that were just shown, not every visible layer.

<!-- entry: perf -->
