---
'@weasel-js/paint': patch
---

An over-saturated OKLCh color comes back at the most chroma sRGB holds for its lightness and hue, so blue's own hue reaches `#0000ff`.

Hues beside blue may now differ from it by more than they did, because sRGB is concave there. No built-in theme swatch changes.

<!-- entry: fix visual -->
