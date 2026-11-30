---
'@weasel-js/devtools': major
---

A recorded history step names its entries by the same string ids as `get-history`'s stack listing, so a step matches its row with `===`.

`DevtoolsHistoryRecord.entries[].id` is a `string` where it was a `number`, and `DEVTOOLS_PROTOCOL` is 2, so a panel and a page built on different sides of this change refuse each other rather than misread it.

```ts
// before
const row = slice.historyEntries?.find((e) => e.id === String(record.entries[0].id));
// after
const row = slice.historyEntries?.find((e) => e.id === record.entries[0].id);
```

<!-- entry: breaking api -->
