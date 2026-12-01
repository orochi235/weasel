---
'@weasel-js/paint': minor
'@weasel-js/ui': minor
---

`paintGradientTrack` takes `breaks`, places where the ramp jumps, such as gradient stops, and draws a jump there as a hard edge.

`sampledCssStops` takes the same list as a fourth argument, and `rampSamples` returns the points both read, each with its color from below and from above:

```ts
paintGradientTrack({ gradient, samples: 32, breaks: stops.map((s) => s.offset) });
```

<!-- entry: api -->
