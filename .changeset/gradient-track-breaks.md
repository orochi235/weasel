---
'@weasel-js/paint': minor
'@weasel-js/ui': minor
---

`paintGradientTrack` takes `breaks`, fractions where the ramp jumps or turns between samples, such as a gradient's stops; each is read from both sides, so a jump stays a hard edge.

`sampledCssStops` takes the same list as a fourth argument, and `rampSamples` returns the points both read, each with its color from below and from above:

```ts
paintGradientTrack({ gradient, samples: 32, breaks: stops.map((s) => s.offset) });
```

<!-- entry: api -->
