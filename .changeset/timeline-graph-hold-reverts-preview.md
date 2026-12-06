---
'@weasel-js/ui': patch
---

A `Timeline` graph-mode key drag canceled by a hold that starts mid-drag sends `onInput` the keys it began from before calling `onCancel`.

<!-- entry: fix -->
