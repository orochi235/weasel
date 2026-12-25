---
'@weasel-js/prefs-kernel': major
---

A group's switch inside a map entry whose key holds a dot stays live, whether the condition writes the key as `office\.east` or `office.east`.

`PrefOwner` gains an optional `reads`, the paths its `enableIf` reads once a map on the way has settled where its keys end.

<!-- entry: fix api -->
