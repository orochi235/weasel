---
'@weasel-js/audio': major
---

`patternVoicePeaks` is typed `Partial<Record<string, number>>`: a bus the pattern does not use reads `undefined`.

```ts
// before: typed number, and NaN or a throw at run time for an unused bus
const load = patternVoicePeaks(events, opts).sfx;
// after
const load = patternVoicePeaks(events, opts).sfx ?? 0;
```

<!-- entry: breaking fix -->
