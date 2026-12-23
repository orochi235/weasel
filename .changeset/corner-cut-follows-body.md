---
'@weasel-js/core': major
---

A corner handle on a small sheared or mirrored selection takes presses only outside the selection, so its body can still be grabbed

`pointRegionFrame` returns `area`, the convex part of the hit square that takes a press, in place of the spans `u` and `v`, which could not follow a sheared edge. Its points are screen offsets from the region's center:

```ts
const { x, y, area } = pointRegionFrame(shape, xf, view);
```

An optional fourth argument sizes the square by something other than the hit radius.

<!-- entry: breaking fix -->
