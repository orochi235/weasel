---
'@weasel-js/core': minor
---

`readTransformMemory` and `writeTransformMemory` read and put back everything a scene remembers for Transform Again, the ids it left selected included

A host that saves and restores its session, as a recording's baseline does, keeps the whole `TransformMemory` in a form `JSON.stringify` survives, so a repeat after the restore folds a move of a duplicate's copies as it would have before:

```ts
const saved = readTransformMemory(scene) ?? null;
// … later …
if (saved === null) forgetTransform(scene);
else writeTransformMemory(scene, saved);
```

<!-- entry: new api -->
