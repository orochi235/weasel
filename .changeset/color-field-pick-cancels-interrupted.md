---
'@weasel-js/ui': patch
---

A `ColorField` pick interrupted by the field unmounting or turning disabled or read-only is canceled: `onInput` gets the starting color back, then `onCancel` fires, and nothing commits.

<!-- entry: fix -->
