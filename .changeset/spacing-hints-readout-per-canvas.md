---
'@weasel-js/guides': major
---

One spacing hints preset on several canvases gives each canvas a distance readout of its own, so clearing one canvas's readout no longer clears another's.

The preset now makes its readout in `build`, once per canvas, and no longer lists it in `contributions`. `createDistanceReadoutContribution` throws when attached to a second canvas while one holds it; build one per canvas.

```ts
// Before
const readout = preset.contributions?.[0];
// After: one per canvas
const readout = preset.build?.(ctx).contributions?.[0];
```

<!-- entry: breaking fix -->
