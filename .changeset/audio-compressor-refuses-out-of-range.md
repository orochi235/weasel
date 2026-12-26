---
'@weasel-js/audio': major
---

A compressor effect or node refuses a setting outside the range its node runs (threshold -100..0 dB, knee 0..40 dB, ratio 1..20, attack and release 0..1000 ms) with a `RangeError`, rather than the node clamping it quietly.

A `release: 2000` that used to run at one second now throws: pass at most 1000.

```ts
createCompressorEffect(ctx, { release: 1000 });
```

<!-- entry: breaking fix -->
