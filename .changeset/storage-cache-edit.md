---
'@weasel-js/storage': minor
---

`OwnedRecordCache` gains `edit`, a write to part of a record that a late first read makes again on the record it finds

`set` and `delete` still replace the whole record, and either drops an edit made before it. `key` names the part changed: of edits in a row with one key, only the last is made again.

```ts
cache.edit('size', { ...held, width: 3 }, {
  key: 'width',
  onto: (records) => ({ ...(records.get('size') as object), width: 3 }),
});
```

An object of your own typed as an `OwnedRecordCache` has to add it.

<!-- entry: api -->
