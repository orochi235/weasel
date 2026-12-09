---
'@weasel-js/storage': patch
---

IndexedDB adapters whose database and store names run together, such as database `work:archive` with store `records` and database `work` with store `archive:records`, no longer hear each other's writes.

<!-- entry: fix -->
