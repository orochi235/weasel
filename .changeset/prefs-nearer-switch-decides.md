---
'@weasel-js/prefs-schema': patch
---

Where a group's switch and an object leaf's switch both sit inside that object, a field the object's own failed `enableIf` disables stays disabled, and the object's switch stays live so it can be turned back on.

<!-- entry: fix -->
