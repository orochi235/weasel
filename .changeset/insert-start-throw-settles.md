---
'@weasel-js/editing': patch
---

When an insert behavior's `onStart` throws, the behaviors that had already started get `onCancel` and `onSettled(false)`.

<!-- entry: fix -->
