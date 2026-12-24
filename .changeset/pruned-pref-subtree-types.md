---
'@weasel-js/prefs-schema': major
---

`visiblePrefSubtree` and `filterPrefSubtree` return a `PrefGroup`, not the type of the group they are given

Either can drop a key that the schema's own type names, and `visiblePrefSubtree` returns a `PrefLeaf` for a leaf, whose fields it can drop too. Look a node up in the result rather than reading it by name:

```ts
visiblePrefSubtree(schema, false)?.children.grid.default;          // before
const visible = visiblePrefSubtree(schema, false);
const grid = visible === null ? undefined : prefLeafAt(visible, 'grid'); // after
```

<!-- entry: breaking fix -->
