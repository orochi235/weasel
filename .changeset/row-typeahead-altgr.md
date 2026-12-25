---
'@weasel-js/ui-input': minor
'@weasel-js/gestures': minor
'@weasel-js/hud': patch
---

Row typeahead takes a character typed through AltGr, and leaves a Ctrl, Cmd, or Alt chord on Space to its shortcut even mid-search.

`KeyPress` takes an optional `getModifierState`, which DOM and React keyboard events already carry; `rowKey` reads it through `typedWithAltGraph`, whose parameter is now the new `AltGraphPress`, the fields it reads.

<!-- entry: fix api -->
