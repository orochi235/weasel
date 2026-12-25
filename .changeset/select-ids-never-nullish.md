---
'@weasel-js/select': major
---

`@weasel-js/select` refuses `null` and `undefined` as id types, which it could not tell from a missing anchor, parent, or holder.

This is a breaking type change: `Selection`, `SelectContext`, `select`, `rangeOf`, `ParentOf`, `holderOf` and `outermost` now take `K extends NonNullable<unknown>`. An id type that includes `null` or `undefined` (a nullable category key, say) no longer compiles; give the "none" row an id of its own:

```ts
// before: Selection<string | null>, with null for the uncategorized row
const UNCATEGORIZED = Symbol('uncategorized');
type Row = string | typeof UNCATEGORIZED;
let state: Selection<Row> = { ids: [], anchor: null };
```

A generic caller passing its own `K` through adds the same constraint.

<!-- entry: breaking fix -->
