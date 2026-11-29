---
'@weasel-js/routing': patch
---

`heldKeySpec` and `buildToolOffhandBindings` throw on a key list mixing modifier and other keys, such as `['Shift', 'k']`, which let Cmd+K or Ctrl+K engage the binding and block the browser's own shortcut.

Bind the modifier and the other keys with a spec each.

<!-- entry: fix behavior -->
