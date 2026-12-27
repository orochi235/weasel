---
'@weasel-js/labkit': minor
'@weasel-js/storage': minor
---

`createIndexedDbAdapter` returns an adapter with a `close()`, which closes its connection to the database.

A page that creates adapters and drops them calls it once every cache over the adapter has closed:

```ts
await records.close();
storage.close();
```

An adapter used after `close()` opens a new connection. The return type is the exported `IndexedDbAdapter`; `StorageAdapter` is unchanged.

<!-- entry: fix api -->
