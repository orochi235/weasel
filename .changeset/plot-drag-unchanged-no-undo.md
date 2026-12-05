---
'@weasel-js/plot': patch
---

A plot drag that ends on the value it started from adds no undo step. A gantt task's end dragged and snapped back to the same day, say, no longer leaves an "Edit value" step that does nothing.

<!-- entry: fix -->
