---
'@weasel-js/loupe': patch
---

`createLoupeModel` tears itself down over a surface whose `subscribeFrame` calls back at once and reports the lens gone, rather than throwing a `ReferenceError`.

<!-- entry: fix -->
