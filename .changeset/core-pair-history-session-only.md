---
'@weasel-js/core': minor
---

`Scene.serializeHistory` and `pairHistory` take `{ keepSessionOnly }`, so a stack put back in this session keeps its guide steps.

```ts
const paired = pairHistory(scene, { keepSessionOnly: true });
```

`SerializeOptions` is exported beside the other history types.

<!-- entry: api -->
