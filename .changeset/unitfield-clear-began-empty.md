---
'@weasel-js/ui': patch
---

`UnitField` calls `onClear` only when the field held a value before typing, not when an `onInput` preview filled it.

An emptied field that began empty calls `onCancel` instead, so the caller drops the preview.

<!-- entry: rank=40 fix -->
