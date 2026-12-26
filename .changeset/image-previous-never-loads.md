---
'@weasel-js/core': patch
---

Zooming an image node whose replacement is still loading leaves its `previous` picture as it is, with no load of its own.

<!-- entry: fix -->
