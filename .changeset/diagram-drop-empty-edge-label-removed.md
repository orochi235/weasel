---
'@weasel-js/diagram': major
---

`dropEmptyEdgeLabel` is removed: an edge label left empty is dropped by the text edit's `dropEmpty` option.

The option also drops a label left with only whitespace in its runs.

```ts
// before
useSceneTextEdit(scene, host, { onEnd: (id) => dropEmptyEdgeLabel(scene, id) });
// after
useSceneTextEdit(scene, host, { dropEmpty: (node) => diagramLabelOf(node) !== null });
```

<!-- entry: breaking api -->
