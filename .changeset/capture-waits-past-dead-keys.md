---
'@weasel-js/routing': patch
---

`captureKey` waits past a dead key and a keystroke an IME is composing. It no longer records a binding for the key `Dead` or `Process`.

<!-- entry: rank=0 fix -->
