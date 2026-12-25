---
"@weasel-js/renderer": major
"@weasel-js/paint-kinds": major
"@weasel-js/core": major
---

A paint kind is built from, and asks for, a `ColorRamp` instead of a stop list and a space.

`PaintKindEntry.fromStops`, `PaintBindContext.ramp`, `meshFromStops`, and `buildGradientRamp` each take one ramp, so a stop's `ease` and the ramp's `hue` arrive with the stops:

```ts
registerPaintKind({
  // before
  fromStops: (stops, space) => asPaint({ kind: 'wash', stops, interpolate: space }),
  bind: (ctx, fill) => bindWash(ctx.ramp(fill.stops, fill.interpolate)),
  // after
  fromStops: ({ stops, interpolate, hue }) => asPaint({ kind: 'wash', stops: placedStops(stops), interpolate, hue }),
  bind: (ctx, fill) => bindWash(ctx.ramp(fill)),
});
```

A gradient paint is a ramp as it is. A ramp's stops may be bare colors: `placedStops` gives each an offset.

<!-- entry: rank=5 breaking api -->
