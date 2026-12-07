---
'@weasel-js/editing': patch
---

`setFill`, `setStroke` and `setFocused` on active paints store a solid color in the same spelling the color setters do, a 6-digit color with its alpha as `opacity`.

<!-- entry: fix -->
