---
'@weasel-js/geom': minor
---

`extractPolylines` takes `offsetSpace`, a symmetric map naming the space its `offset` is measured in, so edges built in a stretched space are held to the tolerance.

`flattenCubicWithArcLen` and `flattenQuadraticWithArcLen` take the same map as an optional last argument, and `SymmetricMap2` names its type. Unset, flattening is unchanged.

```ts
extractPolylines(path, { flattenTolerance: 0.5, offset: 5, offsetSpace: { p: 4, q: 0, r: 0.25 } });
```

<!-- entry: api -->
