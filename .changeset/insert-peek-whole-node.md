---
'@weasel-js/core': major
'@weasel-js/editing': patch
---

An insert's preview and its behaviors see the shape where the dep will store it

`InsertDep.peek` answers the whole node less its id (`InsertPeek`: `kind`, `parent`, `layer`, `pose`, `data`), so the preview measures it with the descriptor its kind picks, under its parent as shown, with a factory's own offset and a pasteboard-off page's shift. Each behavior is handed the same box. `sceneWorldUnder` takes a stored pose to world.

```ts
peek(bounds, extras, ends) {
  const node = make(bounds, extras, ends);
  return node && { kind: 'mark', parent: node.parent, layer: node.layer, pose: node.pose, data: node.data };
}
```

<!-- entry: breaking fix api visual -->
