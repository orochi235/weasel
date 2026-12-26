---
"@weasel-js/cursor": major
---

A cursor sink clearing its override no longer erases a newer painted override another writer set, since `PaintedCursorState` keeps one override per writer

`setOverride` takes an optional `owner`: each writer's entry is its own, the one written last shows, and null withdraws only that writer's. `clearOverrides()` withdraws them all, and `getOverride(owner)` reads one writer's entry. A plain `setOverride` is the anonymous writer's and works as before. Code implementing `PaintedCursorState` itself adds both:

```ts
const state: PaintedCursorState = {
  // …
  setOverride(cursor, owner) { /* keep `cursor` under `owner`, newest shown */ },
  clearOverrides() { /* withdraw every owner's override */ },
  getOverride(owner) { /* the override showing, or `owner`'s own */ },
};
```

<!-- entry: breaking fix api -->
