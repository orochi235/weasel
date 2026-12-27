---
"@weasel-js/font": major
---

`registerFont` rejects an atlas image whose size is not the one its metrics describe

A PNG from another bake than its JSON drew the wrong part of the atlas for every glyph. The registration now fails, naming
both sizes, and a face it would have replaced keeps drawing. Bake the two files together, or resize neither: the image
must be `common.scaleW` × `common.scaleH` pixels.

```ts
await registerFont('Brand', {}, brandJsonUrl, brandPngUrl); // both from one gen-font run
```

<!-- entry: breaking fix -->
