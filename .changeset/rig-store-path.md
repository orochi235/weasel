---
'@weasel-js/core': major
---

`bindRig`, `useRig`, and `useRigNode` take a `storePath` beside `restPath`, saying where a bake puts a bent path.

A rig with a `restPath` of its own and skinned nodes now throws from `bake()` without one, where it used to write a `data.path` nothing read. Add the writer that goes with the reader:

```ts
useRigNode({
  scene, node,
  restPath: ({ data }) => data.outline,
  storePath: ({ data }, path) => ({ ...data, outline: path }),
});
```

<!-- entry: fix api breaking -->
