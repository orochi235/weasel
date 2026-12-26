---
'@weasel-js/renderer': major
---

An image loader can answer with the size its source declares, and `loadImageBitmap` does for an SVG.

An `ImageLoader` now resolves to an `ImageBitmap` or a `LoadedImage`, `{ bitmap, natural }`. A loader that hands sources on to `loadImageBitmap` or `imageLoader()` needs no change, and an SVG too large for one texture then repeats at its declared size in an image pattern. Code that reads the bitmap itself needs to take either form:

```ts
const answer = await loadImageBitmap(src);
const bitmap = 'bitmap' in answer ? answer.bitmap : answer;
```

<!-- entry: breaking api fix -->
