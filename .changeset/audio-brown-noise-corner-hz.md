---
'@weasel-js/audio': major
---

Brown noise keeps its corner near 23 Hz at every sample rate, and `noiseSamples` takes the sample rate as a third argument.

Brown's coloring pole is now set from a corner in Hz, so a 96 kHz context no longer loses bass a 44.1 kHz one keeps. `noiseSamples` needs the rate the samples play at:

```ts
// before
noiseSamples('brown', length);
// after
noiseSamples('brown', length, ctx.sampleRate);
```

At 48 kHz the loop is unchanged. It throws a `RangeError` on a rate that is not a positive number.

<!-- entry: breaking fix -->
