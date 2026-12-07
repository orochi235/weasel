---
'@weasel-js/svg': patch
---

SVG export with `text: 'embed'` declares a face standing in for a missing bold or italic at its own weight and style, so readers synthesize the bold or slant the canvas draws.

<!-- entry: fix -->
