---
'@weasel-js/routing': patch
---

`captureGesture` keeps a click waiting for a double click when Escape comes in the window. It resolves to that click, as for any other key, rather than `null`.

<!-- entry: rank=-5 fix -->
