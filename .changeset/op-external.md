---
"@weasel-js/history": minor
"@weasel-js/core": minor
---

`Op.external()` names the part of an op that writes outside the scene, so undo restores both halves.

```ts
const rename: Op = {
  apply: () => { scene.update(id, { data: { name: to } }); index.set(id, to); },
  invert: () => renameOp(id, to, from),
  external: () => setIndexOp(id, from, to),
};
```

A scene records its own writes in place of an op handed to `applyBatch`, so what such an op also wrote elsewhere was lost on undo. The op `external()` answers is recorded beside those writes, saved with them, and taken back with them when a batch throws. An op without it should write one or the other.

<!-- entry: api new -->
