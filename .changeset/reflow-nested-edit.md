---
'@weasel-js/core': patch
---

`onReflow` hears an edit's arranged moves even when a scene subscriber makes another edit before the first one reports; the nested edit reports first.

<!-- entry: fix -->
