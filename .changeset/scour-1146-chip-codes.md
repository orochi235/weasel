---
'@weasel-js/gestures': minor
'@weasel-js/routing': patch
---

Shortcut lists show a key that only a binding's `code` names, such as Shift for `{ key: 'F13', code: 'ShiftLeft' }`.

`@weasel-js/gestures` exports `usKeyNameOf(code)`, the key a physical key sends on a US keyboard, and `isLayoutKey(code)`, whether that depends on the layout.

<!-- entry: fix api -->
