---
'@weasel-js/editor': patch
---

`editorMenuBar` throws on a menu title whose key is a number such as `'2026'`, which the bar would draw ahead of the titles before it, naming the key and asking for one that is not a number.

<!-- entry: fix behavior -->
