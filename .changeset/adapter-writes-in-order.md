---
'@weasel-js/storage': patch
---

`StorageAdapter`'s documentation now states that writes must land in the order they were made, though the caller does not wait for each, and the adapter contract suite checks it; a server-backed adapter serializes its requests to meet it.

<!-- entry: fix -->
