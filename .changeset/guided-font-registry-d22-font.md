---
"@weasel-js/font": major
---

`glyphNeedsArea` takes the glyph's whole texture-to-pixel map, so it answers for sheared and turned glyphs as the shader does.

It took the pixels per unit of u and of v; it now takes `[ux, uy, vx, vy]`, the pixel offset a unit step along u makes and then along v (the new `GlyphPxPerUv` type):

```ts
// before
glyphNeedsArea(fieldPerUv, pxPerU, pxPerV);
// after, for an unturned, unsheared glyph
glyphNeedsArea(fieldPerUv, [pxPerU, 0, 0, pxPerV]);
```

<!-- entry: breaking api -->
