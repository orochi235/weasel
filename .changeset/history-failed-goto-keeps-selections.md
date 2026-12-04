---
'@weasel-js/history': patch
---

A `goto` that throws and walks back now leaves every entry's recorded selections as they were, so the next undo or redo restores the selection the entry recorded.

<!-- entry: fix -->
