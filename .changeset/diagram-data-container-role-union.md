---
'@weasel-js/diagram': major
---

`DataContainer` is a union on `role`, so a pool given `members` or `reorder`, or a container given `lanes` or `axis`, no longer type-checks.

The two members are exported as `DataPlainContainer` and `DataPool`, over `DataRegionFields`. Code that builds a region from a computed role branches on it:

```ts
const region: DataContainer = role === 'pool'
  ? { id, role, axis, lanes }
  : { id, role, members };
```

Untyped data giving a region the other role's fields warns once per field in development, and they stay ignored.

<!-- entry: breaking api fix -->
