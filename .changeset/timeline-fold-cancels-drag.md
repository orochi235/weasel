---
'@weasel-js/ui': patch
---

Folding a nested `Timeline` row while one of its keys is being dragged cancels the drag: `onInput` gets the tracks it began from, then `onCancel` is called.

<!-- entry: fix -->
