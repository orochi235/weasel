---
'@weasel-js/prefs-kernel': patch
---

`prefStatusAt` answers for a list itself at a step that is not an index, such as `rows.length`, and reads a map's `*` as any entry rather than part of a key.

<!-- entry: fix -->
