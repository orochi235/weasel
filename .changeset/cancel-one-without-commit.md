---
'@weasel-js/animator': minor
---

`cancel` takes `{ commit: false }`, which drops one animation without committing where it was

The target's committed value stays as it stands, and its other animations go on. `target.stop({ commit: false })` still
ends every animation on the target.

```ts
handle.cancel({ commit: false });
animator.cancel(handle, { commit: false });
```

A stagger, loop, or timeline passes it to what it runs.

<!-- entry: rank=5 api -->
