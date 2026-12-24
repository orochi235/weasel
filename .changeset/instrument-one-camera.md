---
"@weasel-js/labkit": major
---

An `Instrument`'s type refuses the camera combinations that throw when its trial opens.

Breaking: `orbit` no longer typechecks beside `canvas` or `stage`, nor `dragDrop` without `canvas`. Remove the
capability the trial's camera does not use. `canvas` with `stage`, and `orbit: false` beside either, still typecheck.

`Instrument` is now a type alias, `InstrumentCore & CameraDeclaration`, so an interface can no longer extend it. To add
a `canvas` to a value typed only as `Instrument`, say that it has no orbit:

```ts
const drawn: Instrument = { ...instrument, orbit: false, canvas: { layers } };
```

<!-- entry: breaking fix -->
