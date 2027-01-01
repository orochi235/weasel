---
'@weasel-js/diagram': minor
'@weasel-js/diagram-elk': patch
---

A registered outline is told whether its node holds rows, so it can leave them room only when there are some

Each `OutlineDef` method takes an `OutlineContext` as its last argument, whose `labeled` is true for a node with any row. `outlinePath`, `outlineDetail`, `outlineSolid`, `contentBox`, `boxForContent`, `outlineRings`, `outlinePolyline`, and `portsOnOutline` take one too, and read a node as unlabeled without it:

```ts
outlinePath(trait.outline, bounds, outlineContextOf(trait));
```

A built body's trait records `labeled`, and `GraphNode` and `GraphCluster` carry it for a layout that places ports. A body saved without it is read by the rows it records.

<!-- entry: new api -->
