---
'@weasel-js/prefs': patch
---

An option of a scoped paint pinned empty stays empty after a reload, where it took the shared paint or the default.

It is stored as `{ $empty: true }`, since `null` there means no paint.

<!-- entry: fix data -->
