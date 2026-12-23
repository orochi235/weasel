---
'@weasel-js/core': minor
---

`scene.history.recordEntry` inside `scene.batch` adds its ops to the batch's own entry, so they undo as one step with it.

A batch that throws takes them back too. The entry keeps the batch's label and options.

<!-- entry: fix behavior -->
