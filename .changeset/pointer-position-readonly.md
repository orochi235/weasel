---
'@weasel-js/routing': major
'@weasel-js/core': major
---

`PointerWorldPos` is readonly, so a position read from the pointer store can no longer be edited in place and then go unannounced

The value `get()` and `usePointerPosition()` return is the store's own snapshot. To adjust it, publish a new value:

```ts
const pos = store.get()!;
pos.world.x = snap(pos.world.x); store.set(pos);                    // before: changed every reader silently, then dropped
store.set({ ...pos, world: { ...pos.world, x: snap(pos.world.x) } }); // after
```

<!-- entry: breaking fix -->
