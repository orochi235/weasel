---
'@weasel-js/routing': patch
---

`heldKeySpec` throws on a key list mixing modifier and other keys, such as `['Shift', 'k']`. Such a list let Cmd+K or Ctrl+K engage the binding and block the browser's own shortcut; `buildToolOffhandBindings` throws on one too.

Bind the modifier and the other keys with a spec each.

<!-- entry: fix behavior -->
