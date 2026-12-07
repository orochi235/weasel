---
'@weasel-js/routing': patch
---

A pointer store notifies its readers when a publisher moves the position object it published before and sets it again. The store holds a copy of what is set, so a publisher that later checks whether the store still holds its position compares against `get()` read after its `set`.

<!-- entry: fix -->
