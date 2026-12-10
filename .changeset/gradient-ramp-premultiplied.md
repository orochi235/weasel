---
'@weasel-js/renderer': patch
---

A gradient fading out to a transparent stop no longer tints the fade with the transparent stop's color.

The ramp atlas now holds premultiplied texels, so `buildGradientRamp` returns premultiplied RGBA, and the ramp a registered paint kind gets from `ramp()` is premultiplied too: a kind's shader that reads its color straight divides by alpha first, as it does for a texture from `createTexture`.

<!-- entry: fix visual behavior -->
