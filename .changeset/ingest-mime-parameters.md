---
'@weasel-js/gestures': patch
---

A `drop` or `paste` spec's exact MIME type accepts an item whose type carries parameters. So `types: ['text/plain']` takes pasted `text/plain;charset=utf-8`.

<!-- entry: fix -->
