---
'@weasel-js/core': patch
---

A `KeyState` attached in a popout, an iframe or a shadow tree releases keys by its target's own window and keeps them while focus stays inside.

It tracks keys in the capture phase, so a keyup whose propagation a handler stops still releases its key, and an element target moved to another document follows it there. Owned keys are still prevented in the bubble phase.

<!-- entry: fix -->
