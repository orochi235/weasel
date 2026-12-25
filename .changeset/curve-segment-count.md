---
'@weasel-js/geom': major
---

A `CurveRepresentation` says how many segments it draws from a set of anchors, with `segmentCount(anchors)`

The shipped representations answer one per pair of anchors, and NURBS one per knot span, so four anchors draw one cubic NURBS segment. A representation of your own has to add it:

```ts
const mine: CurveRepresentation = {
  // …
  segmentCount: (anchors) => Math.max(0, anchors.length - 1),
};
```

<!-- entry: breaking api fix -->
