---
'@weasel-js/geom': major
'@weasel-js/core': major
---

`snipPathsAtCrossings` finds crossings on the curves themselves, so both paths of a crossing are cut at the same point

Each path is cut once at a place however many others cross it there, and two copies of one curve are left whole. The `flattenTolerance` option and the `SnipAtCrossingsOptions` type are gone, since nothing is flattened:

```ts
snipPathsAtCrossings(paths, { flattenTolerance: 0.01 }); // before
snipPathsAtCrossings(paths); // after
```

<!-- entry: breaking fix -->
