---
'@weasel-js/prefs-schema': patch
---

Of two switches inside one object leaf, the object's own decides what in it stays live. A field its failed `enableIf` disables stays disabled, and its switch stays live so it can be turned back on.

<!-- entry: fix -->
