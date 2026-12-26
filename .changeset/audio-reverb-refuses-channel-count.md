---
'@weasel-js/audio': major
---

A reverb effect or node refuses an impulse with other than 1, 2 or 4 channels with a `RangeError`, before making a node or resampling it, rather than failing in the browser's convolver.

Downmix or pick channels of a 3- or 6-channel impulse yourself before handing it over.

```ts
createReverbEffect(ctx, { impulse: impulseResponse(ctx, 2, { channels: 2 }) });
```

<!-- entry: breaking fix -->
