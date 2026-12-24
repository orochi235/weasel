---
"@weasel-js/paint": major
"@weasel-js/core": major
"@weasel-js/prefs-schema": major
"@weasel-js/ui": major
---

A color ramp and a gradient paint share one shape, so any gradient paint can be read as a ramp.

`ColorRamp` takes a gradient's field names, and blends in `'rgb'` unless told otherwise, as a gradient does. Write `'oklch'` out where a ramp relied on the old default:

```ts
{ colors: ['#12233a', '#a9e2f3'] } // before
{ stops: ['#12233a', '#a9e2f3'], interpolate: 'oklch' } // after

{ colors, space: 'srgb' } // before
{ stops: colors } // after
```

This is the ramp `RampSwatch`, `colorRampCss`, and an enum pref option take. A `pref.ramp` given colors alone still blends in OKLCH. `ColorInterpolationSpace` is gone: `ColorSpace` now names every space, with `'rgb'` for what was `'srgb'`, in `rampColor`, `colorRamp`, `mixRgba`, `mixRgbaWeighted`, and `interpolateSrgb` too.

`colorSampler(ramp)` and `sampleColorRamp(ramp, t)` read a color from a ramp or a gradient paint. `@weasel-js/paint` has `@msb235/blits` as a peer dependency.

<!-- entry: rank=10 breaking api -->
