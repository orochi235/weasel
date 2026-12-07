---
'@weasel-js/editing': patch
---

`createPickerSelectTool`'s docs say its empty-canvas click and marquee need the dispatcher's `classifyTarget` to report `'empty'` where `pickEvery` finds nothing.

<!-- entry: fix -->
