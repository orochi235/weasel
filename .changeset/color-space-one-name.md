---
"@weasel-js/paint": major
"@weasel-js/core": major
---

`ColorInterpolationSpace` is gone: `ColorSpace` names every space a color blends in, with `'rgb'` for what was `'srgb'`.

`rampColor`, `colorRamp`, `mixRgba`, `mixRgbaWeighted`, and `interpolateSrgb` take a `ColorSpace`. An `'srgb'` left behind in untyped code blends through OKLab.

```ts
mixRgba(a, b, 0.5, 'srgb'); // before
mixRgba(a, b, 0.5, 'rgb'); // after
```

<!-- entry: breaking api -->
