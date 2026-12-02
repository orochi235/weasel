---
'@weasel-js/loupe': patch
---

`createLoupeModel` tears down, rather than throwing, when `subscribeFrame` calls back at once and the lens is gone.

<!-- entry: fix -->
