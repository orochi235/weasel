---
"@weasel-js/paint": major
"@weasel-js/core": major
---

`sampleGradientStops`, `resolveGradientStops`, and `sampleResolvedStops` are gone: `sampleColorRamp` and `colorSampler` read a gradient's stops.

They take the paint itself, so its `interpolate`, `hue`, and every stop's `ease` are read with its stops. Both are in `@weasel-js/paint`.

```ts
// one color, in hex
sampleGradientStops(paint.stops, t, paint.interpolate);
sampleColorRamp(paint, t);

// many colors, parsed once
const resolved = resolveGradientStops(paint.stops);
sampleResolvedStops(resolved, t, paint.interpolate);
const at = colorSampler(paint);
at(t);
```

`placedStops(paint.stops)` gives the stops in order. The `ResolvedGradientStop` type is gone with them.

<!-- entry: breaking api -->
