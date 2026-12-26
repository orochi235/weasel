---
'@weasel-js/core': major
---

Color samples read images and curves as the canvas painted them: a render worker's sampler opens with the module's `imageMinification` and `flattenTolerance`, and `<SceneCanvas>`'s `colorAt` with its `flattenTolerance`, where both used a raster session's mipmap filtering and 0.25 px flatness.

`RasterSessionOptions` takes `imageMinification` and `flattenTolerance` (defaults unchanged, `'mipmap'` and `{ px: 0.25 }`), and `ColorAtSource` takes the canvas's two.

<!-- entry: api fix visual -->
