---
'@weasel-js/renderer': major
'@weasel-js/core': major
---

`placedPaintThrough` no longer takes `onWarn`

A paint now holds whatever an affine map does to it, so there is nothing to report. Drop the option:

```ts
placedPaintThrough(paint, matrix, { onWarn, scale }); // before
placedPaintThrough(paint, matrix, { scale });         // after
```

<!-- entry: rank=-5 breaking api -->
