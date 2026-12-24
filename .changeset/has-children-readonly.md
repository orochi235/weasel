---
'@weasel-js/core': minor
---

`hasChildren` narrows a node's `children` to present but still readonly, so a write to a scene node's child list no longer typechecks

A write there skipped history and the render-order cache. This is breaking for code that mutated `children` after the guard: change the tree with `scene.move` or `scene.reorder` instead.

```ts
if (hasChildren(node)) node.children.reverse(); // no longer compiles
```

<!-- entry: breaking fix -->
