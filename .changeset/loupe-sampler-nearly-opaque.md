---
"@weasel-js/loupe": patch
"@weasel-js/labkit": patch
---

`createSampler` and `compositeOver` count a layer lying under almost opaque ones when it still changes the color.

<!-- entry: fix visual -->
