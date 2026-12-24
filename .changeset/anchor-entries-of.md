---
"@weasel-js/geom": minor
---

`anchorEntriesOf(path)` maps each anchor `pathToAnchors` answers to its entries in a per-anchor array, such as `vertexWidths`.

The two count apart after a subpath that a curve closes, which stores its first anchor twice, so an editor writes every entry an anchor has:

```ts
for (const e of anchorEntriesOf(path)[index]) widths[e] = 12;
```

<!-- entry: api -->
