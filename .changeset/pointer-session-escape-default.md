---
'@weasel-js/routing': minor
---

`openPointerSession` and `useHandleDrag` now cancel a drag on Escape by default, reported as `'escape'`.

Pass `escape: false` for a drag whose owner reads Escape itself:

```ts
openPointerSession(el, down, callbacks, { escape: false });
useHandleDrag({ onMove, escape: false });
```

<!-- entry: rank=10 behavior -->
