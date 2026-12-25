---
"@weasel-js/paint": minor
---

`rampSamples` reads any kind of value over any span of a ramp, and `rampBreaks(stops)` gives the places a ramp jumps or turns.

```ts
const at = colorSampler(ramp);
rampSamples((t) => rgbaToHex(at(t)), 24, rampBreaks(ramp.stops)); // hex, 0 to 1
rampSamples(at, 24, rampBreaks(ramp.stops), [0.25, 0.5]); // RGBA, from 0.25 to 0.5
```

<!-- entry: new api -->
