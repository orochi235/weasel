---
'@weasel-js/routing': patch
---

`captureGesture` and `captureKey` wait past a dead key and a keystroke an IME is composing, rather than recording a binding for the key `Dead` or `Process`.

<!-- entry: rank=0 fix -->
