---
'@weasel-js/editor': minor
---

`openSessionRecords` opens an app's session in IndexedDB or another store and moves a newer copy across from `localStorage`.

Pass the store, the scene's key, and the keys saved beside it; it resolves the opened records, or `undefined` where
the store will not open, leaving the session in `localStorage`. The scenes' `savedAt` stamps decide which copy wins,
and an unstamped `localStorage` scene that loses is kept under `<primaryKey>:set-aside`, or
`<primaryKey>:set-aside:2` and on when an earlier one is kept there.

```ts
const records = await openSessionRecords({
  storage: createIndexedDbAdapter({ database: 'my-app' }),
  primaryKey: 'my-app:scene',
  dependentKeys: ['my-app:history'],
});
```

<!-- entry: api new -->
