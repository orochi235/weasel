---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

An `applyOps` dep can answer `false` to say its batch was refused, and the action settles as not committed

An `applyOps` hook that hands the batch to a scene can return what `scene.applyBatch` answers. Behaviors' `onSettled` then hears `false`, and an insert puts back the selection its press cleared. A hook that returns nothing is still taken as landed.

```ts
useDepSource('applyOps', () => (ops, label) => scene.applyBatch(ops, label, adapter));
```

<!-- entry: fix api -->
