---
"@weasel-js/geom": major
"@weasel-js/path-tools": patch
---

`projections` for `solveConstraints` and `unsatisfiedConstraints` lists a map per anchor a constraint names

Each constraint's maps are in the order `constraintAnchors` lists its anchors, so an anchor named twice can be read through two maps.

```ts
const link = { kind: 'coincident', anchors: [2, 7] } as const;
// before
unsatisfiedConstraints(points, [link], { projections: [new Map([[2, mapA], [7, mapB]])] });
// after
unsatisfiedConstraints(points, [link], { projections: [[mapA, mapB]] });
```

<!-- entry: breaking api -->
