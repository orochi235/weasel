---
'@weasel-js/labkit': major
---

A loupe magnifies by its factor on the page, and picks the color it shows, when its host or the element it is drawn in is scaled.

`LensSourceRequest` and `LensSlotProps` gain a required `slotScale`, the client px per CSS px of the lens's interior on each axis, and `requestsOf` takes it as its last argument. A `LensSource` of your own that measures in client px draws each of them at the factor over that scale:

```ts
// Before
const drawn = request.factor;
// After
const drawn = { x: request.factor / request.slotScale.x, y: request.factor / request.slotScale.y };
```

One that measures in a host's px also multiplies by that host's own scale. A source whose `capture` feeds the Pixel grid or Difference reports the result as `drawn` on its `LensCapture`. `drawSourceLens` and `drawCanvasLens` take a `factor` per axis as well as one number (`PerAxis`).

<!-- entry: breaking api fix -->
