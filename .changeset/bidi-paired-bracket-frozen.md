---
"@weasel-js/bidi": major
---

`pairedBracket` returns a frozen record, so writing to one no longer changes later lookups or bracket pairing in `analyze`.

`PairedBracket`'s `pair` and `kind` are now `readonly`, and the records are shared table entries frozen when the table is built. Code that edited a returned record copies it first:

```ts
const mine = { ...pairedBracket(cp)! };
```

<!-- entry: breaking fix -->
