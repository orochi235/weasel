---
'@weasel-js/labkit': minor
---

`draftState` writes the states a drag passes through, all one undo step that the next `setState` settles.

`RenderContext`, `useTrialState` and `TrialWriters` carry it. A drag settled on the state it began with leaves no step; settle a canceled drag with that state. A `TrialWriters` or a render context built by hand has to supply `draftState`.

```tsx
onPointerMove={(e) => ctx.draftState((s) => ({ ...s, at: pointAt(e) }))}
onPointerUp={(e) => ctx.setState((s) => ({ ...s, at: pointAt(e) }))}
```

<!-- entry: rank=5 new api -->
