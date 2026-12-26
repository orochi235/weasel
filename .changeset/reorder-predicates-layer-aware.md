---
'@weasel-js/core': minor
---

`canBringForward` and `canSendBackward` take an optional `layerOf` and then answer for the reorder op, which steps among siblings on the same layer.

```ts
const enabled = canBringForward(siblings, selected, (id) => scene.get(id)?.layer);
```

<!-- entry: api fix -->
