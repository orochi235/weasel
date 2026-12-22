---
'@weasel-js/core': minor
'@weasel-js/parallax': minor
---

A render layer's `effects` can be a function of the view and the size being drawn, as a layer group's can.

Use it for a pass sized in CSS pixels or world units: `effects: (view, dims) => blur({ radius: 4 * dims.dpr })`. It is read on every frame, outside `deps`. `LayerEffects` names the type. Code that reads a layer's `effects` as a list has to handle the function too.

<!-- entry: api new -->
