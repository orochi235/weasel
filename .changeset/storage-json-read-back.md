---
'@weasel-js/storage': minor
---

A record cache over localStorage or the URL hash no longer takes the JSON form of its own write as another tab's change.

A `StorageAdapter` that stores JSON can say so with the new optional `sameStored(written, read)`, which the record cache uses to compare a record it reads back with what it wrote. `localStorageAdapter`, `sessionStorageAdapter` and `urlHashAdapter` answer with the package's `sameStored`; an adapter without it is compared by structured-clone equality.

<!-- entry: fix api -->
