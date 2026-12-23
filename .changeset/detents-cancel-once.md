---
'@weasel-js/ui': minor
'@weasel-js/ui-input': minor
---

A canceled `useDetents` drag sends `onInput` the value it began from and nothing in between

`Slider` and `createControlEdits`' host take `onRollback`, called alone in place of the `onInput` and `onCancel` of a canceled edit, for a wrapper that puts the start back itself.

<!-- entry: fix api -->
