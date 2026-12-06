---
'@weasel-js/ui': patch
---

Folding a nested `Timeline` row mid-drag cancels the drag: `onInput` gets the tracks it began from, then `onCancel` is called.

<!-- entry: fix -->
