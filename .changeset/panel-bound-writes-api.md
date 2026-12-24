---
'@weasel-js/ui': major
---

`boundWrites` replaces `boundAt` and `recordAfter` in `@weasel-js/ui/components/PanelCells`, and settles several writes made together.

It takes the record and every write made at once, and returns what each stores, each field held against what its siblings store:

```ts
// before
const value = boundAt(leaf, recordAfter(record, path, given), given, held);
// after
const [value] = boundWrites(record, [{ path, leaf, value: given, held }]);
```

<!-- entry: breaking api fix -->
