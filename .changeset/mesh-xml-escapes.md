---
'@weasel-js/renderer': patch
---

`meshGradientXml` escapes the id and colors it writes into attributes, so an id holding `&` or a quote still makes well-formed SVG.

<!-- entry: fix -->
