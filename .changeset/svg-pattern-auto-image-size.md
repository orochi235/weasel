---
'@weasel-js/svg': patch
---

`parseSvg` drops an image pattern whose picture has an `auto` or missing `width` or `height`, with a warning, rather than stretching it over the tile.

<!-- entry: fix visual -->
