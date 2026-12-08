---
'@weasel-js/renderer': patch
---

A gradient fading from a transparent stop no longer picks up that stop's color at the edge of the fade, on WebGL and WebGPU alike.

The ramp atlas `PaintBindContext.ramp` hands a registered paint kind now holds premultiplied texels: a kind's shader that wants straight color divides the alpha back out after sampling.

<!-- entry: fix visual behavior -->
