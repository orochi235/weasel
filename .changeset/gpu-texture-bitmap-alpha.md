---
'@weasel-js/renderer': minor
---

An image texture's data takes `bitmapAlpha`, so WebGL can store a straight `ImageBitmap`'s texels exactly, as WebGPU does.

`{ source, premultiply: false, bitmapAlpha: 'straight' }` for a bitmap made with `premultiplyAlpha: 'none'` keeps its color wherever alpha is low, such as a distance field in a font atlas. Without it WebGL still sends every bitmap through a 2D canvas, which rounds color under low alpha.

<!-- entry: api fix -->
