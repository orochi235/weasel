---
'@weasel-js/ui': patch
---

A click in a DataGrid cell's `contenteditable=""` or `contenteditable="plaintext-only"` editor no longer activates the row, since the row now reads its controls from `@weasel-js/gestures`' `CONTROL_SELECTOR`.

<!-- entry: fix -->
