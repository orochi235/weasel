---
'@weasel-js/gestures': major
'@weasel-js/routing': major
'@weasel-js/core': major
'@weasel-js/editing': major
---

The items of a hovering drag are typed as `PendingIngestItem`, with no `file` or `text` to read

A `DropEvent`'s `items`, the `carried` items `Action.enabled` is asked with, and the `items` an `Action.preview` gets are `DropItem`s: `IngestItem | PendingIngestItem`. An action's `run` still gets `IngestItem`s. Where a preview or a binding's `params` reads contents, check which it has:

```ts
if (item.kind === 'file') show(item.file.name);
else if (item.pending) show(item.mime);
```

`itemTypesFromDataTransfer` returns `PendingIngestItem[]`, and `PreviewParamsOf<P>` names the params a preview gets.

<!-- entry: breaking api fix -->
