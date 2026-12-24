---
'@weasel-js/prefs': patch
---

`usePrefsStore` stops listening to storage after an open that throws, once nothing uses that prefix.

<!-- entry: fix -->
