---
'@weasel-js/svg': patch
---

`parseSvg` warns that an image pattern's picture is read stretched when its `<image>` leaves `preserveAspectRatio` at the default, as it already did for an explicit fit.

<!-- entry: fix -->
