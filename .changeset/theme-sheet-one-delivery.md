---
'@weasel-js/theme': patch
---

A themed shadow root moved between a windowless document and a window keeps a single theme stylesheet.

A pin removed by the next `applyTheme` stops applying, and a release leaves nothing behind.

<!-- entry: fix -->
