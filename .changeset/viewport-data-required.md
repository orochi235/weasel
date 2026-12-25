---
"@weasel-js/core": major
---

`createViewportLayer` requires `data` when the canvas's data is not a type its source layers draw.

A breaking type change: `CreateViewportLayerOptions` is now a type alias, and options whose outer data type is not assignable to the source layers' must name the mapper. Nothing changes at runtime.

```ts
// Before: typed, then handed the source layers an Outer at draw.
createViewportLayer<Outer, Inner>({ id, label, source: [innerLayer], view, bounds });
// After:
createViewportLayer<Outer, Inner>({ id, label, source: [innerLayer], view, bounds, data: (outer) => toInner(outer) });
```

<!-- entry: breaking api -->
