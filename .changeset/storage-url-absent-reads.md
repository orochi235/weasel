---
'@weasel-js/storage': patch
---

`urlHashAdapter` rejects reads and deletes with a `StorageAbsentError` in a server render, as it does sets.

A record cache opened over it there stays unread and holds its writes.

<!-- entry: fix behavior -->
