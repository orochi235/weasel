---
'@weasel-js/svg': patch
---

SVG import warns that an `<image>` with no `preserveAspectRatio` is stretched to its box, since SVG's default fits it inside instead; a cropped image warns likewise.

<!-- entry: fix -->
