---
'@weasel-js/svg': patch
---

A pattern fill's origin is written as a `patternTransform`, so other viewers move the tile's artwork with its box.

An SVG exported earlier with an image pattern at an origin already draws clipped in other viewers, and `parseSvg` now drops that pattern with a warning; export it again from the original.

<!-- entry: fix visual data -->
