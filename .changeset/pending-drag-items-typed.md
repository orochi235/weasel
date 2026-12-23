---
"@weasel-js/gestures": major
"@weasel-js/routing": major
"@weasel-js/core": major
"@weasel-js/editing": major
---

The items an `enabled` or `preview` reads for a drag still in flight are typed as pending, with no `file` or `text`.

`Carried.items`, `DropEvent.items`, and the `items` of a typed `preview` are now `CarriedItem[]`, which is
`IngestItem | PendingIngestItem`; `itemTypesFromDataTransfer` returns `PendingIngestItem[]`. Check `kind` before
reading contents:

```ts
enabled: (deps, at, carried) =>
  carried?.items.some((item) => item.kind === 'file' && item.file.size > LIMIT) ? 'Too large' : true,
```

`run` and content handlers still get `IngestItem`s. `PreviewParamsOf<P>` names the params a `preview` reads.

<!-- entry: rank=5 breaking api fix -->
