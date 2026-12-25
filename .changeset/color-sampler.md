---
"@weasel-js/paint": minor
---

`colorSampler(ramp)` reads the color at any place along a color ramp, and `sampleColorRamp(ramp, t)` reads one, in hex.

```ts
const at = colorSampler({ stops: ['#12233a', '#a9e2f3'], interpolate: 'oklch' });
at(0.25); // [r, g, b, a], each 0 to 1
```

Both throw on a color only CSS can read, such as a `var()`.

<!-- entry: new api -->
