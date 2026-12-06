---
'@weasel-js/font': patch
'@weasel-js/renderer': patch
---

A baked font atlas with translucent texels draws its glyphs from the field as baked, on WebGL and WebGPU alike.

`registerFont` decodes the atlas with `premultiplyAlpha: 'none'`, and the renderer uploads it as held, so alpha no longer scales the distance field. A `GlyphTextureSink`'s `upload` takes an `ImageBitmap` holding straight texels.

<!-- entry: fix -->
