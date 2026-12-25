---
"@weasel-js/paint": major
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

This is the ramp `RampSwatch`, `colorRampCss`, and an enum pref option take. A `pref.ramp` given colors alone still blends in OKLCH.

<!-- entry: rank=10 breaking api -->
