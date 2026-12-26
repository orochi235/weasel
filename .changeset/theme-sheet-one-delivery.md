---
'@weasel-js/theme': patch
---

A themed shadow root moved between a windowless document and a window keeps one theme stylesheet, so a pin removed by the next `applyTheme` stops applying and a release leaves nothing behind.

<!-- entry: fix -->
