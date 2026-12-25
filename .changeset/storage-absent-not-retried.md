---
'@weasel-js/storage': minor
---

A record cache over storage that does not exist here, such as `localStorage` in a server render, no longer retries its first read or a rejected write on a timer, so a render script can exit.

Adapters throw or reject with the new `StorageAbsentError` for such storage, and `isStorageAbsent(error)` tells one; a custom adapter can throw it too. An explicit `read()` or `flush()` still tries.

<!-- entry: fix api -->
