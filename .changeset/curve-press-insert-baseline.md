---
'@weasel-js/ui': patch
---

A curve layer whose `onInput` applies its state at once, as with `flushSync`, has a point inserted by a press on the curve taken back by Escape and by one undo, and its `onChange` reports the state from before the insert.

<!-- entry: fix -->
