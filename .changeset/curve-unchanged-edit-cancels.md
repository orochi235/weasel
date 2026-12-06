---
'@weasel-js/ui': patch
---

A curve layer's key, click, or context-menu edit that leaves its state as it was ends with `onCancel` after the `onInput` it sent, so a caller that opened something on `onInput` can close it.

<!-- entry: fix -->
