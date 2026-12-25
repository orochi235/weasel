---
"@weasel-js/scale": minor
---

`rampScale` reads a color ramp, or a ramp of anything, at a data value's place, through a linear, log, or any other continuous scale.

`sample` reads the ramp, so any sampler fits: `colorSampler(ramp)` from `@weasel-js/paint`, or one of your own.

```ts
const heat = rampScale({ domain: [1, 1000], scale: logScale, sample: colorSampler(ramp) });
heat.map(50); // the color
heat.ticks().map(heat.position); // where a legend puts each tick, 0 to 1
```

A value past the domain takes the ramp's nearest end, and `NaN` takes its start.

<!-- entry: rank=5 new api -->
